import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenantId: TENANT };
const LEADS = [{ id: "lead-1", tenant_id: TENANT, phone: "050-1234567" }];

Deno.test(
  "normalize-lead-phones refuses a caller outside the tenant, before reading or writing leads",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger", { leads: LEADS });
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
    assert(!run.calls.some((c) => c.url.pathname === "/rest/v1/leads"));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(`normalize-lead-phones lets a ${caller} through`, async () => {
    const run = await runGated(ENTRY, BODY, caller, { leads: LEADS });
    assertEquals(run.status, 200);
    const body = run.body as { scanned: number; changed: number };
    assertEquals([body.scanned, body.changed], [1, 1]);
  });
}
