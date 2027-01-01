import type { MemoryReader } from "../../_shared/carmen/memory-gate.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { FindingDraftReply } from "../finding-draft/reply.ts";
import type { ToolApproval, ToolExecutionContext } from "../tool-context.ts";
import type { ClientScope } from "./client-scope.ts";

/** Inputs supplied before caller/tenant scope is prepared. */
export type ExecuteToolInput = {
  name: string;
  args: Record<string, unknown>;
  supabase: DbClient;
  tenantId: string;
  userId: string | null;
  callerCampaignerId?: string | null;
  agentId?: string | null;
  callerRole?: string | null;
  callerManagedAgencyIds?: Array<string> | null;
  callerPhone?: string | null;
  waNotify?: ToolExecutionContext["waNotify"];
  waChatScope?: ToolExecutionContext["waChatScope"];
  surface?: string | null;
  runningAgentTaskId?: string | null;
  conversationId?: string | null;
  approval?: ToolApproval;
  /** The chat's app origin (request Origin), for full links to files the app serves. */
  appLinkOrigin?: string | null;
  // The person talking to Carmen in this run (resolveHumanRequesterUserId).
  // Omitted = nobody can vouch for a client contact, so calls are not logged.
  humanRequesterUserId?: string | null;
  // The "תעדי <code>" this run answers (confirm_finding_draft); omitted = none.
  findingDraftReply?: FindingDraftReply | null;
  /** What the signed-in member may read (member-scope.ts); omitted = the phone caller's scope. */
  memberScope?: ClientScope | null;
  /** What the run already found its caller may read from memory; omitted = worked out here. */
  memoryReader?: MemoryReader;
  /** The caller writes its own log row for a send (direct-send.ts). */
  sendLogged?: boolean;
};
