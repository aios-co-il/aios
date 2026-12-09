import type { RunState } from "./state.ts";
import { runCallerPhone } from "../caller-trust.ts";
import { CALLER_ROLE_PRIORITY } from "../caller-roles.ts";
import { MANAGER_ROLES } from "../../_shared/carmen/manager-roles.ts";
import { resolveHumanRequesterUserId } from "../client-card-contact-policy.ts";
import { findingDraftReplyOf } from "../finding-draft/reply.ts";
import { loadDevEscalationTierFromDb } from "../../_shared/carmen-access-policy.ts";
import { turnPersonaSource } from "../turn-persona.ts";
import { asUuidOrNull } from "../../_shared/uuid.ts";
import { findCarmenTenantStaffByPhone } from "../../_shared/carmen/tenant-staff.ts";

/** Resolves caller identity, persona and permission scope in order. */
export async function resolveRunCaller(
  run: RunState,
): Promise<Response | string | void> {
  await matchCallerCampaigner(run);
  await selectActingUser(run);
  selectCallerPersona(run);
  await loadActingUserRoles(run);
  await resolveCallerPermissions(run);
}

/**
 * Matches the verified caller phone to the tenant's staff: its own active
 * campaigner, or a member whose profile points at a shared campaigner row
 * (the same rule the WhatsApp group gate admits by). An unmatched phone stays
 * unresolved, and the tools then see no client's data (client-scope.ts).
 */
async function matchCallerCampaigner(run: RunState): Promise<void> {
  run.callerCampaignerId = null;
  run.callerStaffUserId = null;
  run.callerName = run.user_name || null;
  run.callerPhone = runCallerPhone(run.input.bodyJson);
  if (!run.callerPhone || !run.resolvedTenantId) {
    return;
  }

  const staff = await findCallerStaff(run);
  if (!staff) {
    return;
  }
  run.callerCampaignerId = staff.campaignerInTenant ? staff.campaignerId : null;
  run.callerStaffUserId = staff.userId;
  run.callerName = staff.displayName || run.callerName;
  console.log(
    `[AGENT] Resolved caller phone ${run.callerPhone} → staff ${staff.displayName} (campaigner ${staff.campaignerId}, in tenant: ${staff.campaignerInTenant})`,
  );
}

/** The tenant staff member for the caller phone; a failed read leaves the caller unresolved. */
async function findCallerStaff(run: RunState) {
  try {
    return await findCarmenTenantStaffByPhone(
      run.supabase,
      run.resolvedTenantId,
      run.callerPhone ?? "",
    );
  } catch (error) {
    console.error("[AGENT] caller staff lookup failed; caller unresolved", {
      tenantId: run.resolvedTenantId,
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/** Selects the user whose permissions govern this run. */
async function selectActingUser(run: RunState): Promise<void> {
  run.callerRole = null;
  run.callerUserId = null;
  run.callerManagedAgencyIds = [];

  if (run.callerCampaignerId) {
    const { data: prof } = await run.supabase
      .from("profiles")
      .select("id")
      .eq("campaigner_id", run.callerCampaignerId)
      .maybeSingle();
    run.callerUserId = prof?.id || null;
  }

  if (!run.callerUserId && run.callerStaffUserId) {
    run.callerUserId = run.callerStaffUserId;
  }

  if (
    !run.callerUserId &&
    run.resolvedUserId &&
    run.resolvedUserId !== "system"
  ) {
    run.callerUserId = run.resolvedUserId;
  }
}

/** Selects the presentation persona separately from the acting user. */
function selectCallerPersona(run: RunState): void {
  run.personaSource = turnPersonaSource(
    run.input.surface,
    run.input.bodyJson,
    run.callerUserId,
  );
}

/** Loads roles and managed agencies for the acting user. */
async function loadActingUserRoles(run: RunState): Promise<void> {
  if (run.callerUserId) {
    const { data: roles, error: rolesError } = await run.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", run.callerUserId)
      .or(`tenant_id.eq.${run.resolvedTenantId},tenant_id.is.null`);

    if (rolesError) {
      throw rolesError;
    }

    const roleList: Array<string> = (roles || []).map((r) => r.role);

    // Priority order
    for (const r of CALLER_ROLE_PRIORITY) {
      if (roleList.includes(r)) {
        run.callerRole = r;
        break;
      }
    }

    if (
      run.callerRole === "team_manager" ||
      run.callerRole === "agency_manager"
    ) {
      const { data: mng } = await run.supabase
        .from("user_managed_agencies")
        .select("agency_id")
        .eq("user_id", run.callerUserId);
      run.callerManagedAgencyIds = (mng || []).map((m) => m.agency_id);
    }

    console.log(
      `[AGENT] Caller role: ${run.callerRole} (user_id=${run.callerUserId}, managed_agencies=${run.callerManagedAgencyIds.length})`,
    );
  }
}

/** Resolves requester identity and escalation permissions after role loading. */
async function resolveCallerPermissions(run: RunState): Promise<void> {
  run.isManagerRoleCaller =
    !!run.callerRole && MANAGER_ROLES.includes(run.callerRole);
  run.isTeamManagerCaller = run.callerRole === "team_manager";
  run.humanRequesterUserId = resolveHumanRequesterUserId({
    userId: run.callerUserId,
    surface: run.input.surface,
    automationId: run.automation_id,
  });
  run.findingDraftReply = findingDraftReplyOf(
    run.command_text,
    run.wa_notify ?? run.input.bodyJson.wa_chat_scope,
  );
  run.devEscalationTier = await loadDevEscalationTierFromDb(run.supabase, {
    tenantId: run.resolvedTenantId,
    agentId: run.agent_id || null,
    userId: run.callerUserId || asUuidOrNull(run.resolvedUserId),
    campaignerId: run.callerCampaignerId,
    phone: run.callerPhone,
  });
  run.canEscalateDevFixes = run.devEscalationTier !== null;
  console.log(
    `[AGENT] Dev-escalation tier=${run.devEscalationTier ?? "none"} (campaigner=${run.callerCampaignerId || "none"}, phone=${run.callerPhone || "none"})`,
  );
}
