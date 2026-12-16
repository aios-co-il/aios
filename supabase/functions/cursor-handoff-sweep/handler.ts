import {
  classifyTerminalStatus,
  type CursorAgentStatus,
} from "../_shared/cursor-handoff/cursor-status.ts";
import type {
  DeliverCursorHandoffReplyParams,
  DeliverCursorHandoffReplyResult,
} from "../_shared/cursor-handoff/deliver-reply.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import {
  listOverdueHandoffs,
  touchCheckedHandoff,
  type OverdueCursorHandoff,
} from "./store.ts";

export type { OverdueCursorHandoff } from "./store.ts";

const OVERDUE_AGE_MS = 10 * 60_000;
const BATCH_LIMIT = 20;

/** Dependencies injected for unit tests. */
export type CursorHandoffSweepDeps = {
  isServiceCaller: (req: Request) => boolean;
  getApiKey: () => string;
  createSupabase: () => DbClient;
  listOverdue?: (
    sb: DbClient,
    cutoffIso: string,
    limit: number,
  ) => Promise<Array<OverdueCursorHandoff>>;
  touchChecked?: (
    sb: DbClient,
    handoff: OverdueCursorHandoff,
    patch: {
      lastCheckedAt: string;
      runId: string | null;
      prUrl: string | null;
    },
  ) => Promise<void>;
  getAgentStatus: (
    apiKey: string,
    agentId: string,
  ) => Promise<CursorAgentStatus>;
  deliverReply: (
    sb: DbClient,
    params: DeliverCursorHandoffReplyParams,
  ) => Promise<DeliverCursorHandoffReplyResult>;
  now: () => number;
};

/**
 * Safety sweep (every 5 min via pg_cron): inspects `cursor_handoffs` that were
 * sent >10 min ago and never answered. When Cursor reports FINISHED or ERROR,
 * posts one status line (+ PR URL) via the idempotent `cursor_handoff_reply` RPC
 * and marks the handoff `finished` or `error`.
 */
export function createCursorHandoffSweepHandler(deps: CursorHandoffSweepDeps) {
  return async function handle(req: Request): Promise<Response> {
    if (!deps.isServiceCaller(req)) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }

    const apiKey = deps.getApiKey();
    if (!apiKey) {
      console.error("[cursor-handoff-sweep] CURSOR_API_KEY is not configured");
      return Response.json(
        { error: "CURSOR_API_KEY is not configured" },
        { status: 503 },
      );
    }

    const sb = deps.createSupabase();
    const nowMs = deps.now();
    const cutoffIso = new Date(nowMs - OVERDUE_AGE_MS).toISOString();
    const listOverdue = deps.listOverdue ?? listOverdueHandoffs;
    const touchChecked = deps.touchChecked ?? touchCheckedHandoff;

    const overdue = await listOverdue(sb, cutoffIso, BATCH_LIMIT);
    let checked = 0;
    let posted = 0;
    let skipped = 0;
    let failed = 0;

    for (const handoff of overdue) {
      checked++;
      try {
        const live = await deps.getAgentStatus(apiKey, handoff.cursor_agent_id);
        const prUrl = live.prUrl ?? handoff.pr_url;

        await touchChecked(sb, handoff, {
          lastCheckedAt: new Date(nowMs).toISOString(),
          runId: live.runId,
          prUrl,
        });

        const terminal = classifyTerminalStatus(live.status);
        if (!terminal) {
          skipped++;
          continue;
        }

        const line = formatSweepStatusLine(
          handoff.id,
          terminal,
          prUrl,
          live.summary,
        );
        const delivery = await deps.deliverReply(sb, {
          handoffId: handoff.id,
          tenantId: handoff.tenant_id,
          text: line,
          targetStatus: terminal,
          prUrl,
        });

        if (delivery.alreadyAnswered) {
          skipped++;
        } else {
          posted++;
        }
      } catch (error) {
        failed++;
        console.error(
          "[cursor-handoff-sweep] failed handoff",
          handoff.id,
          error instanceof Error ? error.message : String(error),
        );
      }
    }

    return Response.json({ checked, posted, skipped, failed });
  };
}

/** Builds the single status line posted to the Claude thread on FINISHED or ERROR. */
export function formatSweepStatusLine(
  handoffId: string,
  terminal: "finished" | "error",
  prUrl: string | null,
  summary: string | null,
): string {
  const label = terminal === "finished" ? "FINISHED" : "ERROR";
  const parts = [`Status: ${label} (handoff ${handoffId})`];
  if (prUrl) {
    parts.push(`PR: ${prUrl}`);
  }
  if (summary && terminal === "error") {
    parts.push(summary.replace(/\s+/g, " ").slice(0, 200));
  }
  return parts.join(" — ");
}
