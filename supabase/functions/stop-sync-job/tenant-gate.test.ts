import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const JOBS = {
  sync_jobs: [
    { id: "job-1", tenant_id: TENANT },
    { id: "job-2", tenant_id: OTHER_TENANT },
  ],
};
const BODIES = {
  "the tenant": { tenantId: TENANT },
  "a job of the tenant": { jobId: "job-1" },
  "the tenant and its job": { tenantId: TENANT, jobId: "job-1" },
};

for (const [what, body] of Object.entries(BODIES)) {
  Deno.test(
    `stop-sync-job refuses a caller outside the tenant to stop ${what}, before any write`,
    async () => {
      const run = await runGated(ENTRY, body, "stranger", JOBS);
      assertEquals(run.status, 403);
      assertEquals(run.body, { error: "Forbidden" });
      assert(!wroteOrCalledOut(run.calls));
    },
  );

  for (const caller of ["member", "superAdmin"] as const) {
    Deno.test(`stop-sync-job lets a ${caller} stop ${what}`, async () => {
      const run = await runGated(ENTRY, body, caller, JOBS);
      assertEquals(run.status, 200);
      const stop = run.calls.find((c) => c.method === "PATCH");
      assertEquals(stop?.url.searchParams.get("tenant_id"), `eq.${TENANT}`);
    });
  }
}

Deno.test("stop-sync-job stops nothing for an unknown job", async () => {
  const run = await runGated(ENTRY, { jobId: "job-9" }, "member", JOBS);
  assertEquals(run.status, 200);
  assertEquals(run.body, { success: true, stoppedJobs: 0 });
  assert(!wroteOrCalledOut(run.calls));
});

Deno.test(
  "stop-sync-job does not stop another tenant's job named with the caller's tenant",
  async () => {
    const run = await runGated(
      ENTRY,
      { tenantId: TENANT, jobId: "job-2" },
      "member",
      JOBS,
    );
    const stop = run.calls.find((c) => c.method === "PATCH");
    assertEquals(stop?.url.searchParams.get("id"), "eq.job-2");
    assertEquals(stop?.url.searchParams.get("tenant_id"), `eq.${TENANT}`);
  },
);
