import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import { fakeSupabase } from "../../_shared/testing/fake-supabase.ts";
import { logUserSend } from "./user-send-log.ts";

const ORG = "11111111-1111-4111-8111-111111111111";
const USER = "33333333-3333-4333-8333-333333333333";
const PHONE = "972500000001";

type Call = Parameters<typeof logUserSend>[1];

/** The rows logged for this call. */
async function logged(
  context: Partial<Call["context"]> = {},
  result: unknown = { success: true },
) {
  const db = fakeSupabase({
    tenant_users: [{ tenant_id: ORG, user_id: USER }],
    tenant_member_phones: [{ tenant_id: ORG, user_id: USER, phone: PHONE }],
  });
  await logUserSend(db as unknown as DbClient, {
    context: {
      name: "send_whatsapp_via_gateway",
      tenantId: ORG,
      agentId: null,
      actorUserId: USER,
      humanRequesterUserId: USER,
      surface: "whatsapp",
      callerPhone: PHONE,
      ...context,
    },
    args: { phone: "0500000009", message: "שלום" },
    result,
  });
  return db.inserts.flatMap((insert) => insert.rows);
}

describe("logUserSend", () => {
  it("keeps who asked, what was sent and where, as a finished row", async () => {
    const [row] = await logged();
    assertEquals(
      [row.tenant_id, row.requested_by, row.status, row.action_type],
      [ORG, USER, "executed", "agent_user_send"],
    );
    assertEquals(row.tool_input, { phone: "0500000009", message: "שלום" });
  });

  it("names a WhatsApp requester only by their own phone", async () => {
    // A phone with no user runs as the line's owner, who did not ask.
    assertEquals(await logged({ callerPhone: "972500000002" }), []);
    assertEquals(await logged({ callerPhone: null }), []);
  });

  it("counts Lilo's direct calls, and no automation", async () => {
    const direct = { surface: "agent_direct", humanRequesterUserId: null };
    assertEquals((await logged(direct)).length, 1);
    assertEquals(
      await logged({ surface: "task", humanRequesterUserId: null }),
      [],
    );
  });

  it("skips other tools and messages that did not leave", async () => {
    assertEquals(await logged({ name: "send_message" }), []);
    for (const result of [
      { error: "x" },
      { ambiguous: true },
      { success: true, status: "duplicate_skipped" },
    ]) {
      assertEquals(await logged({}, result), []);
    }
  });
});
