// Only the tenant's people may use its ManyChat key, which the function reads
// with the service role because a signed-in user may not read api_key.
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenantId: TENANT, leadId: "lead-1" };
const ROWS = {
  tenant_integrations: [
    {
      tenant_id: TENANT,
      integration_type: "manychat",
      is_active: true,
      api_key: "mc-key",
    },
  ],
  leads: [{ id: "lead-1", manychat_subscriber_id: "sub-1" }],
};
const MANYCHAT = { other: () => Response.json({ status: "success" }) };

Deno.test(
  "send-meeting-notification refuses a caller outside the tenant, before any outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger", ROWS, MANYCHAT);
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(
    `send-meeting-notification answers a ${caller} from ManyChat`,
    async () => {
      const run = await runGated(ENTRY, BODY, caller, ROWS, MANYCHAT);
      assertEquals(run.status, 200);
      assertEquals(run.body, {
        success: true,
        message: "Meeting notification sent",
        fieldsUpdated: 0,
        automationTriggered: "meeting_scheduled",
      });
    },
  );
}
