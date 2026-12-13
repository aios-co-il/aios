import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const BODY = { tenantId: TENANT, resetFirst: true };

Deno.test(
  "resync-all-leads-to-manychat refuses a caller outside the tenant, before any write or outside call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger");
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(
    `resync-all-leads-to-manychat lets a ${caller} through to the next step`,
    async () => {
      const run = await runGated(ENTRY, BODY, caller);
      assertEquals(run.status, 400);
      assertEquals(
        (run.body as { error: unknown }).error,
        "ManyChat integration not found",
      );
    },
  );
}
