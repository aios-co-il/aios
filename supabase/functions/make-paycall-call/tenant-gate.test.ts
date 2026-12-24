import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const ROW_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BODY = { to_number: "0521112222", tenant_id: TENANT };

Deno.test(
  "make-paycall-call refuses a caller outside the tenant, before any write or call",
  async () => {
    const run = await runGated(ENTRY, BODY, "stranger");

    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(`make-paycall-call lets a ${caller} through`, async () => {
    const run = await runGated(ENTRY, BODY, caller);

    // No Paycall connection is seeded, so the next step answers 422.
    assertEquals(run.status, 422);
  });
}

for (const [table, key] of [
  ["leads", "lead_id"],
  ["clients", "client_id"],
] as const) {
  Deno.test(
    `make-paycall-call refuses another tenant's ${table} row`,
    async () => {
      const run = await runGated(ENTRY, { ...BODY, [key]: ROW_ID }, "member", {
        [table]: [{ id: ROW_ID, tenant_id: OTHER_TENANT }],
      });

      assertEquals(run.status, 403);
      assert(!wroteOrCalledOut(run.calls));
    },
  );

  Deno.test(
    `make-paycall-call accepts the tenant's own ${table} row`,
    async () => {
      const run = await runGated(ENTRY, { ...BODY, [key]: ROW_ID }, "member", {
        [table]: [{ id: ROW_ID, tenant_id: TENANT }],
      });

      assertEquals(run.status, 422);
    },
  );
}
