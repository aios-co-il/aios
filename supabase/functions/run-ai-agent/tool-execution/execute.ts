import { executeWithContext } from "./dispatch.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ToolApproval } from "../tool-context.ts";
import type { FindingDraftReply } from "../finding-draft/reply.ts";
import { prepareToolDispatch } from "../tool-dispatch.ts";
import { loadDevEscalationTierFromDb } from "../../_shared/carmen-access-policy.ts";
import { getAccessibleTenantIds } from "./tenants.ts";
import { guardedToolClient } from "./tenant-guard-scope.ts";
import { loadTenantGuardScope } from "./tenant-guard-scope.ts";
import { loadClientScope, type ClientScope } from "./client-scope.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { financeRefusal } from "./finance-access.ts";
import { orgApprovalAnswer } from "../org-approval/gate.ts";
import { SUPABASE_URL } from "../runtime.ts";
import { SUPABASE_SERVICE_ROLE_KEY } from "../runtime.ts";

/** Prepares verified caller and tenant scope before either normal or direct tool dispatch. */
export async function executeTool({
  name,
  args,
  supabase,
  tenantId,
  userId,
  callerCampaignerId,
  agentId,
  callerRole,
  callerManagedAgencyIds,
  callerPhone,
  waNotify,
  waChatScope,
  surface,
  runningAgentTaskId,
  conversationId,
  approval = {},
  appLinkOrigin,
  humanRequesterUserId,
  findingDraftReply,
  memberScope,
}: ExecuteToolInput): Promise<unknown> {
  const prepared = await prepareToolDispatch(
    name,
    {
      tenantId,
      userId,
      callerCampaignerId,
      agentId,
      callerRole,
      callerManagedAgencyIds,
      callerPhone,
    },
    {
      loadTier: (caller) => loadDevEscalationTierFromDb(supabase, caller),
      accessibleTenants: (id) => getAccessibleTenantIds(supabase, id),
      sharedAgencyGrants: async (id) =>
        (await loadTenantGuardScope(supabase, id)).sharedAgencies,
    },
  );

  if ("refusal" in prepared) {
    return prepared.refusal;
  }

  const financeRefused = await financeRefusal(supabase, name, {
    tenantId,
    userId: asUuidOrNull(userId),
    callerRole,
    callerPhone,
    surface,
  });
  if (financeRefused) {
    return financeRefused;
  }

  const clients =
    memberScope ??
    (await loadClientScope(supabase, {
      tenantId,
      surface,
      callerPhone,
      callerCampaignerId,
      callerRole,
      callerManagedAgencyIds,
      waNotify,
    }));
  if (clients) {
    console.log(
      `[client-scope] ${name}: ${clients.reason}, ${clients.clientIds.length} clients${clients.includeUnassigned ? " + unassigned rows" : ""}`,
    );
  }

  const toolContext: ToolExecutionContext = {
    ...prepared.scope,
    supabase: await guardedToolClient(supabase, tenantId, clients),
    tenantId,
    userId,
    name,
    waNotify,
    waChatScope,
    callerCampaignerId,
    agentId,
    callerRole,
    callerManagedAgencyIds,
    callerPhone,
    surface,
    runningAgentTaskId,
    conversationId,
    approval,
    appLinkOrigin,
    humanRequesterUserId,
    findingDraftReply,
    SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY,
  };

  const waiting = await orgApprovalAnswer(args, toolContext);

  if (waiting) {
    return waiting;
  }

  return executeWithContext(args, toolContext, executeTool);
}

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
};
