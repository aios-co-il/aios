import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenantId: TENANT, resetFirst: true };

Deno.test(
  "start-sync-job refuses a caller outside the tenant, before any write or outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger");
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(`start-sync-job lets a ${caller} start the sync`, async () => {
    const run = await runGated(ENTRY, BODY, caller);
    assertEquals(run.status, 200);
    assert(run.calls.some((c) => c.method === "PATCH"));
  });
}
