import { executeWithContext } from "./dispatch.ts";
import { prepareToolDispatch } from "../tool-dispatch.ts";
import { loadDevEscalationTierFromDb } from "../../_shared/carmen-access-policy.ts";
import { getAccessibleTenantIds } from "./tenants.ts";
import { guardedToolClient } from "./tenant-guard-scope.ts";
import { loadTenantGuardScope } from "./tenant-guard-scope.ts";
import { loadMemoryReader } from "../../_shared/carmen/memory-gate.ts";
import { loadClientScope } from "./client-scope.ts";
import type { ExecuteToolInput } from "./execute-input.ts";
import type { ToolExecutionContext } from "../tool-context.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { financeRefusal } from "./finance-access.ts";
import { logUserSend } from "./user-send-log.ts";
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
  memoryReader: givenReader,
  sendLogged = false,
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

  const memoryReader =
    givenReader ??
    (await loadMemoryReader(supabase, {
      tenantId,
      userId: asUuidOrNull(userId),
      chat: waNotify ?? waChatScope,
      unidentified: !!callerPhone && !callerCampaignerId && !callerRole,
    }));
  const toolContext: ToolExecutionContext = {
    ...prepared.scope,
    supabase: await guardedToolClient(supabase, tenantId, {
      clients,
      memory: memoryReader,
    }),
    memoryReader,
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

  const result = await executeWithContext(args, toolContext, executeTool);

  // An approved call and a logged direct send already have their own row.
  if (!approval.approvalId && !sendLogged) {
    await logUserSend(supabase, { context: toolContext, args, result });
  }

  return result;
}
