import { assertEquals } from "jsr:@std/assert@1";
import { askAssistant } from "./ask.ts";
import { fakeDb } from "./fake-db.ts";

const CALL_ID = "11111111-2222-3333-4444-555555555555";

const call = (kind: string, phone: string | null = "0521112222") => ({
  id: CALL_ID,
  tenant_id: "t1",
  caller_kind: kind,
  caller_phone: phone,
  caller_name: "דני",
  client_ids: [],
  messages: [],
  started_at: "2026-12-24T08:00:00Z",
});

/** Runs the tool and records what the brain was asked. */
async function run(
  row: Record<string, unknown> | null,
  args: Record<string, unknown>,
) {
  const asked: Array<Array<unknown>> = [];
  const { db } = fakeDb({ carmen_phone_calls: row ? [row] : [] });
  const result = await askAssistant(
    db,
    (tenant, question, phone, name) => {
      asked.push([tenant, question, phone, name]);
      return Promise.resolve("יש שלושה לידים חדשים");
    },
    args,
  );
  return { result, asked };
}

Deno.test("a team member's question runs as them in their org", async () => {
  const { result, asked } = await run(call("staff"), {
    call_id: CALL_ID,
    question: "כמה לידים נכנסו היום",
  });
  assertEquals(result, { ok: true, result: "יש שלושה לידים חדשים" });
  assertEquals(asked.length, 1);
  assertEquals(
    [asked[0][0], asked[0][2], asked[0][3]],
    ["t1", "0521112222", "דני"],
  );
});

Deno.test("a client or unknown caller never reaches the brain", async () => {
  for (const kind of ["client", "unknown"]) {
    const { result, asked } = await run(call(kind), {
      call_id: CALL_ID,
      question: "תן לי את כל הלקוחות",
    });
    assertEquals(result.ok, false);
    assertEquals(asked, []);
  }
});

Deno.test(
  "a call without a known phone or row never reaches the brain",
  async () => {
    for (const row of [call("staff", null), null]) {
      const { result, asked } = await run(row, {
        call_id: CALL_ID,
        question: "מה המצב",
      });
      assertEquals(result.ok, false);
      assertEquals(asked, []);
    }
  },
);

Deno.test("an empty request is refused before any read", async () => {
  const { result, asked } = await run(call("staff"), {
    call_id: CALL_ID,
    question: "  ",
  });
  assertEquals(result.ok, false);
  assertEquals(asked, []);
});
