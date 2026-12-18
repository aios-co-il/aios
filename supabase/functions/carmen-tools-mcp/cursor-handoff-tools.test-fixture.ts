import type { CursorHandoffDeps } from "./cursor-handoff-tools.ts";
import type {
  ActiveRouteTarget,
  CursorHandoffRow,
  NewCursorHandoff,
} from "./cursor-handoff-store.ts";

export const TENANT_A = "11111111-1111-4111-8111-111111111111";
export const TENANT_B = "22222222-2222-4222-8222-222222222222";
export const HANDOFF_ID = "33333333-3333-4333-8333-333333333333";

/** Builds a sample handoff row owned by TENANT_A. */
export function makeSampleHandoff(
  overrides: Partial<CursorHandoffRow> = {},
): CursorHandoffRow {
  return {
    id: HANDOFF_ID,
    tenant_id: TENANT_A,
    route_id: "route-1",
    conversation_id: "conv-1",
    reply_session: "session_abc123",
    cursor_agent_id: "bc-1",
    agent_name: "Bot",
    run_id: null,
    task: "Fix",
    status: "sent",
    pr_url: null,
    ...overrides,
  };
}

/** Builds injectable fake dependencies for Cursor handoff tool unit tests. */
export function makeHarness(opts?: {
  routes?: Record<string, ActiveRouteTarget>;
  recentCount?: number;
  handoffs?: Array<CursorHandoffRow>;
  followUpKind?: "ok" | "busy" | "gone";
}) {
  const inserted: Array<NewCursorHandoff> = [];
  const launchedPrompts: Array<{
    promptText: string;
    startingRef: string;
    name: string;
  }> = [];
  const snapshots: Array<{
    tenantId: string;
    handoffId: string;
    prUrl?: string | null;
  }> = [];
  const handoffs = new Map<string, CursorHandoffRow>(
    (opts?.handoffs ?? []).map((h) => [`${h.tenant_id}:${h.id}`, h]),
  );

  const deps: CursorHandoffDeps = {
    store: {
      async findActiveRoute(tenantId, replySession) {
        return opts?.routes?.[`${tenantId}:${replySession}`] ?? null;
      },
      async countRecentLaunches() {
        return opts?.recentCount ?? 0;
      },
      async insertHandoff(row) {
        inserted.push(row);
      },
      async findHandoff(tenantId, handoffId) {
        return handoffs.get(`${tenantId}:${handoffId}`) ?? null;
      },
      async updateCheckSnapshot(tenantId, handoffId, patch) {
        snapshots.push({ tenantId, handoffId, prUrl: patch.prUrl });
      },
    },
    getApiKey: () => "crsr_test_key",
    async launchAgent(args) {
      launchedPrompts.push({
        promptText: args.promptText,
        startingRef: args.startingRef,
        name: args.name,
      });
      return {
        id: "bc-launched-1",
        url: "https://cursor.com/agents/bc-launched-1",
        reused: false,
      };
    },
    async getAgentStatus(_key, agentId) {
      return {
        status: "FINISHED",
        runId: "run-99",
        branch: "cursor/cursor-two-way-pipe",
        prUrl: "https://github.com/aios-co-il/aios/pull/2300",
        summary: "All tests green",
        url: `https://cursor.com/agents/${agentId}`,
      };
    },
    async sendFollowUp(_key, agentId) {
      const kind = opts?.followUpKind ?? "ok";
      if (kind === "busy") {
        return {
          kind: "busy",
          id: agentId,
          url: `https://cursor.com/agents/${agentId}`,
        };
      }
      if (kind === "gone") {
        return { kind: "gone" };
      }
      return {
        kind: "ok",
        id: agentId,
        url: `https://cursor.com/agents/${agentId}`,
        reused: true,
      };
    },
    now: () => Date.parse("2026-12-15T12:00:00Z"),
    newId: () => HANDOFF_ID,
  };

  return { deps, inserted, launchedPrompts, snapshots };
}
