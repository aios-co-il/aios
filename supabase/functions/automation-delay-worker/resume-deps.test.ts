import { assertEquals } from "jsr:@std/assert@1";
import { leadReplyGuard } from "../_shared/automation-delay/reply-guard.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { resumeDeps } from "./resume-deps.ts";

type Row = Record<string, string | null>;

/** In-memory chat_messages and leads tables that apply the queries' filters. */
function fakeDb(messages: Array<Row>, leads: Array<Row> = []): DbClient {
  function builder(rows: Array<Row>) {
    const tests: Array<(row: Row) => boolean> = [];
    const chain = {
      select: () => chain,
      eq: (col: string, value: string) => {
        tests.push((row) => row[col] === value);
        return chain;
      },
      in: (col: string, values: Array<string>) => {
        tests.push((row) => values.includes(row[col] ?? ""));
        return chain;
      },
      is: (col: string, value: null) => {
        tests.push((row) => (row[col] ?? null) === value);
        return chain;
      },
      gte: (col: string, value: string) => {
        tests.push((row) => Date.parse(row[col] ?? "") >= Date.parse(value));
        return chain;
      },
      maybeSingle: () =>
        Promise.resolve({
          data: rows.find((row) => tests.every((t) => t(row))) ?? null,
          error: null,
        }),
      limit: (n: number) =>
        Promise.resolve({
          data: rows.filter((row) => tests.every((t) => t(row))).slice(0, n),
          error: null,
        }),
    };
    return chain;
  }
  return {
    from: (table: string) => builder(table === "leads" ? leads : messages),
  } as unknown as DbClient;
}

function inbound(createdAt: string): Row {
  return {
    tenant_id: "tenant-1",
    lead_id: "lead-1",
    direction: "inbound",
    created_at: createdAt,
  };
}

Deno.test("leadRepliedSince with a guard from a pause", async (t) => {
  // The run paused at 20:00:00.500; Meta stores a reply at whole seconds.
  const guard = leadReplyGuard(
    true,
    { lead_id: "lead-1" },
    new Date("2026-12-11T20:00:00.500Z"),
  )!;

  await t.step("finds a Meta reply stored in the same second", async () => {
    const deps = resumeDeps(fakeDb([inbound("2026-12-11T20:00:00.000Z")]));
    assertEquals(
      await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
      true,
    );
  });

  await t.step("ignores a reply from the second before", async () => {
    const deps = resumeDeps(fakeDb([inbound("2026-12-11T19:59:59.000Z")]));
    assertEquals(
      await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
      false,
    );
  });

  await t.step(
    "ignores another org's message for the same lead id",
    async () => {
      const deps = resumeDeps(
        fakeDb([
          { ...inbound("2026-12-11T20:05:00.000Z"), tenant_id: "other" },
        ]),
      );
      assertEquals(
        await deps.leadRepliedSince("tenant-1", guard.lead_id, guard.since),
        false,
      );
    },
  );
});

Deno.test(
  "leadRepliedSince with a reply stored without the lead",
  async (t) => {
    const since = "2026-12-24T09:47:00.000Z";
    const reply: Row = {
      ...inbound("2026-12-24T09:58:40.000Z"),
      lead_id: null,
      sender_phone: "972500000001",
    };
    function lead(phone: string | null): Row {
      return { id: "lead-1", tenant_id: "tenant-1", phone };
    }
    function replied(messages: Array<Row>, leads: Array<Row>) {
      const deps = resumeDeps(fakeDb(messages, leads));
      return deps.leadRepliedSince("tenant-1", "lead-1", since);
    }

    for (const phone of ["050-0000001", "+972 50-000-0001", "972500000001"]) {
      await t.step(`finds it when the lead's phone is ${phone}`, async () => {
        assertEquals(await replied([reply], [lead(phone)]), true);
      });
    }

    const notReplies: Array<[string, Row]> = [
      ["another phone", { ...reply, sender_phone: "972500000002" }],
      ["a group", { ...reply, group_id: "group-1" }],
      ["another org", { ...reply, tenant_id: "other" }],
      ["before the wait", { ...reply, created_at: "2026-12-24T09:40:00.000Z" }],
      ["our own side", { ...reply, direction: "outbound" }],
    ];
    for (const [name, message] of notReplies) {
      await t.step(`ignores a message from ${name}`, async () => {
        assertEquals(await replied([message], [lead("050-0000001")]), false);
      });
    }

    await t.step("matches nobody for a missing or partial phone", async () => {
      const partial = { ...reply, sender_phone: "0" };
      assertEquals(await replied([partial], [lead("0")]), false);
      assertEquals(await replied([reply], [lead(null)]), false);
    });
  },
);
