// Only the tenant's people may use its ManyChat key, which the function reads
// with the service role because a signed-in user may not read api_key.
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenantId: TENANT, subscriberId: "sub-1", tagId: 7 };
const ROWS = {
  tenant_integrations: [
    {
      tenant_id: TENANT,
      integration_type: "manychat",
      is_active: true,
      api_key: "mc-key",
    },
  ],
};
const MANYCHAT = { other: () => Response.json({ status: "success" }) };

Deno.test(
  "add-manychat-tag refuses a caller outside the tenant, before any outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger", ROWS, MANYCHAT);
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(`add-manychat-tag answers a ${caller} from ManyChat`, async () => {
    const run = await runGated(ENTRY, BODY, caller, ROWS, MANYCHAT);
    assertEquals(run.status, 200);
    assertEquals(run.body, { success: true, data: { status: "success" } });
  });
}
