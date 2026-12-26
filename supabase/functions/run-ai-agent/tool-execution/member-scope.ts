import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { ClientScope } from "./client-scope.ts";
import {
  isSeoCampaigner,
  readAgencyClientIds,
  readAssignedClientIds,
  readSalesClientIds,
  readSeoClientIds,
  readSharedLeadIds,
} from "./member-scope-reads.ts";
import { NO_CLIENT } from "./tenant-guard.ts";
import { loadTenantGuardScope } from "./tenant-guard-scope.ts";

/** A signed-in member who is not a manager, with every role they hold in the tenant. */
export type ScopedMember = {
  tenantId: string;
  userId: string;
  roles: Array<string>;
  campaignerId: string | null;
  managedAgencyIds: Array<string>;
};

/**
 * What a member reads through their own Claude: the rows the AIOS screens show
 * them, following the read policies of `clients`, `leads` and `tasks`. The
 * policies follow the member's active tenant and the connector follows the
 * tenant they approved, so the rules are applied here with that tenant. Roles
 * add up, a member with no role reads no client, lead or task, and a failed
 * read throws: it never widens. The tenant guard still bounds every id.
 */
export async function loadMemberScope(
  db: DbClient,
  member: ScopedMember,
): Promise<ClientScope> {
  const profile = await readProfile(db, member);
  const [shared, clientIds, leadFilter] = await Promise.all([
    loadTenantGuardScope(db, member.tenantId),
    readClientIds(db, member, profile),
    readLeadFilter(db, member, profile.salesPersonId),
  ]);
  const ids = new Set(clientIds);
  if (seesSharedAgencies(member)) {
    shared.sharedClients.forEach((share) => ids.add(share.clientId));
  }
  const idList = [...ids];
  const inClients = `client_id.in.(${(idList.length ? idList : [NO_CLIENT]).join(",")})`;

  return {
    clientIds: idList,
    includeUnassigned: false,
    reason: `member:${member.roles.join("+") || "no_role"}`,
    tableFilters: {
      leads: leadFilter,
      tasks: taskFilter(member, profile.salesPersonId),
      // The chat scope (chat-scope/) decides which chats without a client the member reads.
      chat_messages: `${inClients},client_id.is.null`,
    },
  };
}

type MemberProfile = { salesPersonId: string | null; seo: boolean };

/** The member's salesperson, and whether they work on SEO clients. */
async function readProfile(
  db: DbClient,
  member: ScopedMember,
): Promise<MemberProfile> {
  // tenant-scope: one row per auth user; the ids it links only reach tenant-filtered queries.
  const { data, error } = await db
    .from("profiles")
    .select("sales_person_id")
    .eq("id", member.userId)
    .maybeSingle();
  if (error) {
    throw new Error(`member scope: profiles: ${error.message}`);
  }
  return {
    salesPersonId: has(member, "sales_person")
      ? (data?.sales_person_id ?? null)
      : null,
    seo: has(member, "seo") || (await isSeoCampaigner(db, member)),
  };
}

/** The clients the member's roles open, before the agencies partners share. */
async function readClientIds(
  db: DbClient,
  member: ScopedMember,
  profile: MemberProfile,
): Promise<Array<string>> {
  const [assigned, managed, sold, seo] = await Promise.all([
    has(member, "campaigner") && member.campaignerId
      ? readAssignedClientIds(db, member.campaignerId)
      : [],
    managedAgencies(member).length
      ? readAgencyClientIds(db, managedAgencies(member))
      : [],
    profile.salesPersonId
      ? readSalesClientIds(db, member.tenantId, profile.salesPersonId)
      : [],
    profile.seo ? readSeoClientIds(db, member.tenantId) : [],
  ]);
  return [...assigned, ...managed, ...sold, ...seo];
}

/** A team manager's leads by agency, a salesperson's own and shared leads, or none. */
async function readLeadFilter(
  db: DbClient,
  member: ScopedMember,
  salesPersonId: string | null,
): Promise<string> {
  const parts: Array<string> = [];
  if (managedAgencies(member).length) {
    parts.push(`agency_id.in.(${managedAgencies(member).join(",")})`);
  }
  if (salesPersonId) {
    parts.push(`sales_person_id.eq.${salesPersonId}`);
    const shared = await readSharedLeadIds(db, member.tenantId, salesPersonId);
    if (shared.length) {
      parts.push(`id.in.(${shared.join(",")})`);
    }
  }
  return parts.join(",") || `id.in.(${NO_CLIENT})`;
}

/** A team manager's tasks by agency, and the tasks assigned to the member. */
function taskFilter(
  member: ScopedMember,
  salesPersonId: string | null,
): string {
  const parts: Array<string> = [];
  if (managedAgencies(member).length) {
    parts.push(`agency_id.in.(${managedAgencies(member).join(",")})`);
  }
  if (has(member, "campaigner") && member.campaignerId) {
    parts.push(`campaigner_id.eq.${member.campaignerId}`);
  }
  if (salesPersonId) {
    parts.push(`sales_person_id.eq.${salesPersonId}`);
  }
  return parts.join(",") || `id.in.(${NO_CLIENT})`;
}

function has(member: ScopedMember, role: string): boolean {
  return member.roles.includes(role);
}

/** The agencies a team manager manages; no other role reads by them. */
function managedAgencies(member: ScopedMember): Array<string> {
  return has(member, "team_manager") ? member.managedAgencyIds : [];
}

/** Team managers and salespeople see the agencies partners share; a campaigner or SEO member only their own clients. */
function seesSharedAgencies(member: ScopedMember): boolean {
  if (has(member, "team_manager")) {
    return true;
  }
  return (
    has(member, "sales_person") &&
    !has(member, "campaigner") &&
    !has(member, "seo")
  );
}
