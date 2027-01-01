import { BYO_OWN_PHONE_TOOLS } from "../../_shared/claude-byo/own-phone-tools.ts";
import { BYO_READ_TOOLS } from "../../_shared/claude-byo/read-tools.ts";
import { MANAGER_ROLES } from "../../_shared/carmen/manager-roles.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ClientScope } from "../tool-execution/client-scope.ts";
import { loadMemberScope } from "../tool-execution/member-scope.ts";
import type { resolveDirectCaller } from "./caller.ts";

/** The caller name claude-byo-mcp sends for a signed-in member's own Claude. */
export const CLAUDE_BYO_CALLER = "claude-byo";

type DirectCaller = Awaited<ReturnType<typeof resolveDirectCaller>>;

/** Whether the call comes from the own Claude of a member who is not a manager. */
export function isMemberClaude(caller: string, scope: DirectCaller): boolean {
  const isManager = !!scope.role && MANAGER_ROLES.includes(scope.role);
  return caller === CLAUDE_BYO_CALLER && !isManager;
}

/**
 * The tools such a member is offered: the ones member-scope.ts narrows and the
 * ones for their own phone, and none to a member with no role in the tenant or
 * whose roles were not read.
 */
export function memberTools<Tool extends { name: string }>(
  pool: Array<Tool>,
  scope: DirectCaller,
): Array<Tool> {
  if (scope.roles.length === 0) {
    return [];
  }
  return pool.filter(
    ({ name }) => BYO_READ_TOOLS.has(name) || BYO_OWN_PHONE_TOOLS.has(name),
  );
}

/** What such a member may read: the rows the AIOS screens show them. */
export async function memberScopeOf(
  db: DbClient,
  tenantId: string,
  scope: DirectCaller,
): Promise<ClientScope> {
  if (!scope.userId) {
    throw new Error("member scope: no user");
  }
  return await loadMemberScope(db, {
    tenantId,
    userId: scope.userId,
    roles: scope.roles,
    campaignerId: scope.campaignerId,
    managedAgencyIds: scope.managedAgencyIds,
  });
}
