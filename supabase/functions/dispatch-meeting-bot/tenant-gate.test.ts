// A signed-in caller dispatches only for their own tenant and its records.
// Members and super admins pass the gate and reach the next check (the test
// env has no RECALL_API_KEY, so that check answers 503).
import { assert, assertEquals } from "jsr:@std/assert@1";
import {
  OTHER_TENANT,
  runGated,
  TENANT,
  wroteOrCalledOut,
} from "../_shared/auth/tenant-member-gate.test-fixture.ts";

const ENTRY = new URL("./index.ts", import.meta.url);
const ROWS = {
  clients: [
    { id: "client-own", tenant_id: TENANT },
    { id: "client-other", tenant_id: OTHER_TENANT },
  ],
  leads: [
    { id: "lead-own", tenant_id: TENANT },
    { id: "lead-other", tenant_id: OTHER_TENANT },
  ],
};
const MEETING = { meeting_url: "https://zoom.us/j/123456789" };

const GATE_TEST = { sanitizeOps: false, sanitizeResources: false } as const;

Deno.test(
  "dispatch-meeting-bot refuses a caller outside the tenant, before any write",
  GATE_TEST,
  async () => {
    const run = await runGated(
      ENTRY,
      { ...MEETING, tenant_id: TENANT },
      "stranger",
      ROWS,
    );
    assertEquals(run.status, 403);
    assertEquals(run.body, { error: "Forbidden" });
    assert(!wroteOrCalledOut(run.calls));
  },
);

for (const caller of ["member", "superAdmin"] as const) {
  Deno.test(
    `dispatch-meeting-bot lets a ${caller} past the gate`,
    GATE_TEST,
    async () => {
      const run = await runGated(
        ENTRY,
        {
          ...MEETING,
          tenant_id: TENANT,
          client_id: "client-own",
          lead_id: "lead-own",
        },
        caller,
        ROWS,
      );
      assertEquals(run.status, 503);
    },
  );
}

for (const field of ["client_id", "lead_id"] as const) {
  Deno.test(
    `dispatch-meeting-bot refuses another tenant's ${field} from a member`,
    GATE_TEST,
    async () => {
      const run = await runGated(
        ENTRY,
        {
          ...MEETING,
          tenant_id: TENANT,
          [field]: field === "client_id" ? "client-other" : "lead-other",
        },
        "member",
        ROWS,
      );
      assertEquals(run.status, 403);
      assertEquals(run.body, { error: "Forbidden" });
      assert(!wroteOrCalledOut(run.calls));
    },
  );
}
