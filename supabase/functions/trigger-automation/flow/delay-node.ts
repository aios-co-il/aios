// A flow's delay node: a short delay waits inside the run, a test run skips
// it, and a longer one pauses the run for automation-delay-worker.
import { serviceClient } from "../../_shared/supabase-clients.ts";
import {
  type DelayStepConfig,
  delayEndsAt,
  MAX_INLINE_DELAY_MS,
} from "../delay-step.ts";
import { leadReplyGuard } from "../../_shared/automation-delay/reply-guard.ts";
import { pauseRunAtDelay } from "../pause-run.ts";

/** What the run loop knows when it reaches a delay node. */
export interface DelayNodeRun {
  tenantId: string;
  automationId: string;
  stepId: string;
  /** The run's entity key; "no-entity" when the run is about no lead. */
  entityKey: string;
  triggerType: string | null;
  payload: Record<string, unknown>;
  config: DelayStepConfig;
  isTestRun: boolean;
  outEdges: Record<string, Array<{ targetId: string }>>;
  skippedNodes: Set<string>;
}

/** Runs one delay node and returns its step response. */
export async function runDelayNode(run: DelayNodeRun) {
  const now = new Date();
  const resumeAt = delayEndsAt(run.config, now);
  const ms = resumeAt.getTime() - now.getTime();
  // A wait that stops on a lead reply always pauses, so the worker can look
  // for the reply before the next step, however short the wait.
  const stopsOnReply =
    leadReplyGuard(run.config.delay_stop_if_lead_replied, run.payload, now) !==
    null;
  if (ms <= MAX_INLINE_DELAY_MS && !stopsOnReply) {
    await new Promise((r) => setTimeout(r, ms));
    return { delayed_ms: ms };
  }
  if (run.isTestRun) {
    // A test run shows the whole flow now instead of pausing.
    return { delayed_ms: ms, skipped_in_test: true };
  }
  // The branch is cut before the write, so a failed pause fails this step
  // instead of sending right away.
  for (const edge of run.outEdges[run.stepId] || []) {
    run.skippedNodes.add(edge.targetId);
  }
  const delayedRunId = await pauseRunAtDelay(serviceClient(), {
    tenantId: run.tenantId,
    automationId: run.automationId,
    delayStepId: run.stepId,
    entityId: run.entityKey !== "no-entity" ? run.entityKey : null,
    triggerType: run.triggerType,
    payload: run.payload,
    config: run.config,
    resumeAt,
  });
  return {
    delayed_ms: ms,
    waiting_until: resumeAt.toISOString(),
    delayed_run_id: delayedRunId,
  };
}
