import { assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import type { handOffOutcome } from "../_shared/project-routes/hand-off.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { handOverWork } from "./work.ts";

const GROUP = "120363000000000001@g.us";
const OWNER_PHONE = "972521234567";

/** What the request's key opened, for a message by this phone. */
function workOf(phone: string) {
  return {
    tenant_id: "tenant",
    group_chat_id: GROUP,
    message: "Dana: תתקנו את זה",
    work_route_id: "route",
    reply_whatsapp: {
      tenant_id: "tenant",
      chat_id: GROUP,
      is_group: true,
      phone_number: phone,
    },
  };
}

/** A database with the work project and one earlier message, recording its filters. */
function fakeDb() {
  const filters: Array<string> = [];
  /** One query chain on a table. */
  function from(table: string) {
    const rows: Record<string, unknown> = {
      carmen_project_routes: {
        id: "route",
        label: "Auto",
        owner_user_id: "owner",
        allowed_phones: [OWNER_PHONE],
      },
      whatsapp_groups: { id: "group-row" },
      chat_messages: [
        {
          direction: "inbound",
          message_text: "הטופס לא עובד",
          sender_name: "Dana",
          sender_phone: null,
          created_at: "2027-01-01T10:00:00Z",
        },
      ],
    };
    const result = { data: rows[table] ?? [], error: null };
    const chain: Record<string, unknown> = {
      eq: (name: string, value: unknown) => {
        filters.push(`${table}.${name}=${value}`);
        return chain;
      },
      single: () => Promise.resolve(result),
      maybeSingle: () =>
        Promise.resolve(rows[table] ? result : { data: null, error: null }),
      then: (resolve: (value: unknown) => unknown) => resolve(result),
    };
    for (const name of ["select", "gte", "order", "limit", "ilike"]) {
      chain[name] = () => chain;
    }
    return chain;
  }
  return { sb: { from } as unknown as DbClient, filters };
}

/** Hands a message by this phone over; returns what the project got. */
async function handOver(phone: string, status: "sent" | "failed" = "sent") {
  const { sb, filters } = fakeDb();
  let got: Parameters<typeof handOffOutcome>[1] | undefined;
  const result = await handOverWork(
    sb,
    "request",
    workOf(phone),
    (_sb, args) => {
      got = args;
      return Promise.resolve({ status, reply: "" });
    },
  );
  return { got, result, filters };
}

Deno.test("handOverWork", async (t) => {
  await t.step(
    "sends the message as written, with the group as quotes",
    async () => {
      const { got, filters } = await handOver(OWNER_PHONE);
      assertEquals(got?.content.startsWith("Dana: תתקנו את זה\n"), true);
      assertStringIncludes(got?.content ?? "", "> Dana: הטופס לא עובד");
      assertEquals(got?.groupRequestId, "request");
      assertEquals(got?.replyWhatsapp?.chat_id, GROUP);
      assertEquals(
        filters.includes("carmen_project_routes.tenant_id=tenant"),
        true,
      );
    },
  );

  await t.step("takes the author's role from their phone", async () => {
    assertEquals((await handOver(OWNER_PHONE)).got?.groupSenderRole, "owner");
    assertEquals(
      (await handOver("972540000000")).got?.groupSenderRole,
      "unknown",
    );
  });

  await t.step("tells the run when the project did not get it", async () => {
    assertStringIncludes(
      JSON.stringify((await handOver(OWNER_PHONE, "failed")).result),
      "error",
    );
  });
});
