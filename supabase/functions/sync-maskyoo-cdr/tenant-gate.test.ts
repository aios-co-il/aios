import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenant_id: TENANT };

Deno.test(
  "sync-maskyoo-cdr refuses a caller outside the tenant, before any write or outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger");

    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(`sync-maskyoo-cdr lets a ${caller} through`, async () => {
    const run = await runGated(ENTRY, BODY, caller);

    // No Maskyoo settings are seeded, so the next step answers 422.
    assertEquals(run.status, 422);
  });
}
