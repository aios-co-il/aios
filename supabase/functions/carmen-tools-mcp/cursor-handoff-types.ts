import type {
  CloudAgentResult,
  FollowUpOutcome,
} from "../_shared/agent-channel/cursor-api.ts";
import type { CursorAgentStatus } from "../_shared/cursor-handoff/cursor-status.ts";

/** Active chat route and latest conversation for a tenant's reply_session. */
export type ActiveRouteTarget = {
  routeId: string;
  label: string;
  conversationId: string;
};

/** Stored Cursor handoff record for one tenant. */
export type CursorHandoffRow = {
  id: string;
  tenant_id: string;
  route_id: string;
  conversation_id: string;
  reply_session: string;
  cursor_agent_id: string;
  agent_name: string;
  run_id: string | null;
  task: string;
  status: string;
  pr_url: string | null;
};

/** Fields written when a new Cursor handoff is launched. */
export type NewCursorHandoff = {
  id: string;
  tenantId: string;
  routeId: string;
  conversationId: string;
  replySession: string;
  cursorAgentId: string;
  agentName: string;
  task: string;
};

/** Persistence seam for Cursor handoff tools so unit tests can inject fakes. */
export type CursorHandoffStore = {
  findActiveRoute: (
    tenantId: string,
    replySession: string,
  ) => Promise<ActiveRouteTarget | null>;
  countRecentLaunches: (tenantId: string, sinceIso: string) => Promise<number>;
  insertHandoff: (row: NewCursorHandoff) => Promise<void>;
  findHandoff: (
    tenantId: string,
    handoffId: string,
  ) => Promise<CursorHandoffRow | null>;
  updateCheckSnapshot: (
    tenantId: string,
    handoffId: string,
    patch: {
      lastCheckedAt: string;
      runId?: string | null;
      prUrl?: string | null;
    },
  ) => Promise<void>;
};

/** Dependencies injected for testing; production uses real Supabase + Cursor API. */
export type CursorHandoffDeps = {
  store: CursorHandoffStore;
  getApiKey: () => string;
  launchAgent: (args: {
    apiKey: string;
    promptText: string;
    name: string;
    startingRef: string;
  }) => Promise<CloudAgentResult>;
  getAgentStatus: (
    apiKey: string,
    agentId: string,
  ) => Promise<CursorAgentStatus>;
  sendFollowUp: (
    apiKey: string,
    agentId: string,
    promptText: string,
  ) => Promise<FollowUpOutcome>;
  now: () => number;
  newId: () => string;
};
