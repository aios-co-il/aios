import { assertEquals } from "jsr:@std/assert@1";
import {
  type PausedRun,
  type ResumeDeps,
  resumePausedRun,
} from "./resume-run.ts";

const run: PausedRun = {
  id: "run-1",
  tenant_id: "tenant-1",
  automation_id: "auto-1",
  delay_step_id: "step-1",
  payload: { lead_id: "lead-1" },
  status_guard: {
    lead_id: "lead-1",
    column: "response_status",
    value: "follow_up_week",
  },
  reply_guard: null,
  approved_at: null,
};

/** Deps for a run that should resume, recording whether the steps ran. */
function deps(overrides: Partial<ResumeDeps> = {}) {
  const calls = { ran: 0 };
  const base: ResumeDeps = {
    automationIsActive: () => Promise.resolve(true),
    delayStepExists: () => Promise.resolve(true),
    leadStatus: () =>
      Promise.resolve({ status: "new", response_status: "follow_up_week" }),
    leadRepliedSince: () => Promise.resolve(false),
    holdForApproval: () => Promise.resolve(false),
    runStepsAfterDelay: () => {
      calls.ran++;
      return Promise.resolve(null);
    },
  };
  return { calls, deps: { ...base, ...overrides } };
}

Deno.test("resumePausedRun", async (t) => {
  await t.step("runs the steps when the lead kept its status", async () => {
    const d = deps();
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "resumed",
      outcome: null,
    });
    assertEquals(d.calls.ran, 1);
  });

  await t.step("stops a run whose messages need approval", async () => {
    const d = deps({ holdForApproval: () => Promise.resolve(true) });
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "awaiting_approval",
      outcome: null,
    });
    assertEquals(d.calls.ran, 0);
  });

  await t.step(
    "runs an approved run without asking again, after the same checks",
    async () => {
      const approved = { ...run, approved_at: "2026-12-24T09:00:00Z" };
      function holdForApproval() {
        return Promise.resolve(true);
      }
      const kept = deps({ holdForApproval });
      const replied = deps({
        holdForApproval,
        leadStatus: () => Promise.resolve(null),
      });

      assertEquals(
        (await resumePausedRun(approved, kept.deps)).status,
        "resumed",
      );
      assertEquals(
        (await resumePausedRun(approved, replied.deps)).status,
        "cancelled",
      );
      assertEquals([kept.calls.ran, replied.calls.ran], [1, 0]);
    },
  );

  await t.step("asks for no approval when the run is cancelled", async () => {
    let asked = 0;
    const d = deps({
      automationIsActive: () => Promise.resolve(false),
      holdForApproval: () => {
        asked++;
        return Promise.resolve(true);
      },
    });
    assertEquals((await resumePausedRun(run, d.deps)).status, "cancelled");
    assertEquals(asked, 0);
  });

  await t.step("cancels when the lead moved to another status", async () => {
    const d = deps({
      leadStatus: () =>
        Promise.resolve({ status: "new", response_status: "not_relevant" }),
    });
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "cancelled",
      outcome: "lead_status_changed",
    });
    assertEquals(d.calls.ran, 0);
  });

  await t.step(
    "cancels a stage wait once the lead got a stop response status",
    async () => {
      const stageRun: PausedRun = {
        ...run,
        status_guard: {
          lead_id: "lead-1",
          column: "status",
          value: "proposal_sent",
          stop_response_statuses: ["not_relevant"],
        },
      };
      const d = deps({
        leadStatus: () =>
          Promise.resolve({
            status: "proposal_sent",
            response_status: "not_relevant",
          }),
      });

      assertEquals(await resumePausedRun(stageRun, d.deps), {
        status: "cancelled",
        outcome: "lead_status_changed",
      });
      assertEquals(d.calls.ran, 0);
    },
  );

  await t.step("cancels when the lead was deleted", async () => {
    const d = deps({ leadStatus: () => Promise.resolve(null) });
    assertEquals(
      (await resumePausedRun(run, d.deps)).outcome,
      "lead_status_changed",
    );
    assertEquals(d.calls.ran, 0);
  });

  await t.step("reads the lead inside the run's org", async () => {
    const seen: Array<string> = [];
    const d = deps({
      leadStatus: (tenantId, leadId) => {
        seen.push(`${tenantId}/${leadId}`);
        return Promise.resolve(null);
      },
    });
    await resumePausedRun(run, d.deps);
    assertEquals(seen, ["tenant-1/lead-1"]);
  });

  await t.step(
    "resumes without a lead check when no guard is stored",
    async () => {
      const d = deps({
        leadStatus: () => Promise.reject(new Error("must not be read")),
      });
      assertEquals(
        (await resumePausedRun({ ...run, status_guard: null }, d.deps)).status,
        "resumed",
      );
    },
  );

  await t.step("cancels when a stored guard cannot be read", async () => {
    const d = deps();
    assertEquals(
      await resumePausedRun({ ...run, status_guard: { lead_id: 7 } }, d.deps),
      { status: "cancelled", outcome: "status_guard_unreadable" },
    );
    assertEquals(d.calls.ran, 0);
  });

  await t.step("cancels a follow-up when the lead replied", async () => {
    const seen: Array<string> = [];
    const replyRun: PausedRun = {
      ...run,
      status_guard: null,
      reply_guard: { lead_id: "lead-1", since: "2026-12-11T20:00:00.000Z" },
    };
    const d = deps({
      leadRepliedSince: (tenantId, leadId, since) => {
        seen.push(`${tenantId}/${leadId}/${since}`);
        return Promise.resolve(true);
      },
    });

    assertEquals(await resumePausedRun(replyRun, d.deps), {
      status: "cancelled",
      outcome: "lead_replied",
    });
    assertEquals(d.calls.ran, 0);
    assertEquals(seen, ["tenant-1/lead-1/2026-12-11T20:00:00.000Z"]);
  });

  await t.step("sends the follow-up when the lead did not reply", async () => {
    const d = deps();
    const replyRun: PausedRun = {
      ...run,
      status_guard: null,
      reply_guard: { lead_id: "lead-1", since: "2026-12-11T20:00:00.000Z" },
    };

    assertEquals((await resumePausedRun(replyRun, d.deps)).status, "resumed");
    assertEquals(d.calls.ran, 1);
  });

  await t.step("cancels when a stored reply guard cannot be read", async () => {
    const d = deps();

    assertEquals(
      await resumePausedRun(
        { ...run, status_guard: null, reply_guard: { lead_id: "lead-1" } },
        d.deps,
      ),
      { status: "cancelled", outcome: "reply_guard_unreadable" },
    );
    assertEquals(d.calls.ran, 0);
  });

  await t.step("cancels when the automation is off or deleted", async () => {
    const d = deps({ automationIsActive: () => Promise.resolve(false) });
    assertEquals(
      (await resumePausedRun(run, d.deps)).outcome,
      "automation_inactive",
    );
    assertEquals(d.calls.ran, 0);
  });

  await t.step("cancels when the delay step was removed", async () => {
    const d = deps({ delayStepExists: () => Promise.resolve(false) });
    assertEquals(
      (await resumePausedRun(run, d.deps)).outcome,
      "delay_step_removed",
    );
    assertEquals(d.calls.ran, 0);
  });

  await t.step("records a skip reason from trigger-automation", async () => {
    const d = deps({
      runStepsAfterDelay: () => Promise.resolve("trigger_config_mismatch"),
    });
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "cancelled",
      outcome: "trigger_config_mismatch",
    });
  });

  await t.step("records a failed step as failed, with its error", async () => {
    const d = deps({
      runStepsAfterDelay: () => Promise.reject(new Error("send failed")),
    });
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "failed",
      outcome: "send failed",
    });
  });

  await t.step("records a failed lookup as failed", async () => {
    const d = deps({
      automationIsActive: () => Promise.reject(new Error("db down")),
    });
    assertEquals(await resumePausedRun(run, d.deps), {
      status: "failed",
      outcome: "db down",
    });
  });
});
