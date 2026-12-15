import type { DbClient } from "../supabase-clients.ts";
import { samePhone } from "./same-phone.ts";
import {
  pickMembership,
  pickProfile,
  type Membership,
  type MemberProfile,
} from "./tenant-staff-pick.ts";

/** A staff member of one tenant, found by their WhatsApp phone. */
export type CarmenTenantStaff = {
  /** Their campaigner row: the tenant's own, else the shared row their profile points at. */
  campaignerId: string;
  /** Whether that campaigner row belongs to this tenant. */
  campaignerInTenant: boolean;
  /** Their login, when the tenant lists them as a member. */
  userId: string | null;
  displayName: string | null;
  role: string;
  isManager: boolean;
};

/** Roles that let a group author speak to Carmen for the whole tenant. */
const GROUP_MANAGER_ROLES = new Set([
  "owner",
  "agency_owner",
  "team_manager",
  "super_admin",
]);

export type CampaignerRow = {
  id: string;
  tenant_id: string;
  full_name: string | null;
  phone: string | null;
};

/**
 * The tenant's staff member with this phone, or null.
 *
 * A user may belong to several tenants while their profile points at one
 * shared campaigner row, so the match is the tenant's own active campaigners
 * plus the campaigner rows of the tenant's members. Phones match on the full
 * last nine digits (`samePhone`). A failed read throws: an unknown author must
 * never be mistaken for staff.
 */
export async function findCarmenTenantStaffByPhone(
  supabase: DbClient,
  tenantId: string,
  phoneNumber: string,
): Promise<CarmenTenantStaff | null> {
  const local = await readCampaigners(supabase, tenantId, phoneNumber);
  const memberships = await readMemberships(supabase, tenantId);
  const profiles = await readMemberProfiles(supabase, memberships);
  const shared = await readSharedCampaigners(
    supabase,
    profiles.map((row) => row.campaigner_id),
    phoneNumber,
  );
  const direct = local[0] ?? null;
  const candidates = [...local, ...shared];
  const profile =
    pickProfile(profiles, memberships, candidates, GROUP_MANAGER_ROLES) ?? null;
  const membership = profile
    ? pickMembership(memberships, profile.id, GROUP_MANAGER_ROLES)
    : null;

  // A tenant-local active campaigner is enough without a login; a shared
  // campaigner row counts only with an explicit role in this tenant.
  if (!direct && !membership) {
    return null;
  }
  const campaigner =
    direct ??
    candidates.find((row) => row.id === profile?.campaigner_id) ??
    candidates[0];
  const role = membership ? String(membership.role) : "campaigner";
  return {
    campaignerId: campaigner.id,
    campaignerInTenant: campaigner.tenant_id === tenantId,
    userId: profile?.id ?? null,
    displayName: profile?.full_name || campaigner.full_name || null,
    role,
    isManager: GROUP_MANAGER_ROLES.has(role),
  };
}

/** The tenant's active campaigners with this phone. */
async function readCampaigners(
  supabase: DbClient,
  tenantId: string,
  phoneNumber: string,
): Promise<Array<CampaignerRow>> {
  const { data, error } = await supabase
    .from("campaigners")
    .select("id, tenant_id, full_name, phone")
    .eq("tenant_id", tenantId)
    .eq("active", true);
  if (error) {
    throw new Error(`tenant staff: campaigners: ${error.message}`);
  }
  return (data ?? []).filter((row) => samePhone(row.phone, phoneNumber));
}

/** Members of the tenant and their roles (tenant_users and user_roles). */
async function readMemberships(
  supabase: DbClient,
  tenantId: string,
): Promise<Array<Membership>> {
  const [tenantUsers, userRoles] = await Promise.all([
    supabase
      .from("tenant_users")
      .select("user_id, role")
      .eq("tenant_id", tenantId),
    supabase
      .from("user_roles")
      .select("user_id, role")
      .eq("tenant_id", tenantId),
  ]);
  for (const result of [tenantUsers, userRoles]) {
    if (result.error) {
      throw new Error(`tenant staff: memberships: ${result.error.message}`);
    }
  }
  return [...(tenantUsers.data ?? []), ...(userRoles.data ?? [])]
    .filter((row) => row.user_id && row.role)
    .map((row) => ({ user_id: row.user_id, role: String(row.role) }));
}

/** Profiles of the members that point at a campaigner row. */
async function readMemberProfiles(
  supabase: DbClient,
  memberships: Array<Membership>,
): Promise<Array<MemberProfile>> {
  const userIds = [...new Set(memberships.map((row) => row.user_id))];
  if (!userIds.length) {
    return [];
  }
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, campaigner_id")
    .in("id", userIds)
    .not("campaigner_id", "is", null);
  if (error) {
    throw new Error(`tenant staff: profiles: ${error.message}`);
  }
  return (data ?? []).filter(
    (row): row is MemberProfile => typeof row.campaigner_id === "string",
  );
}

/** The members' campaigner rows, in any tenant, with this phone. */
async function readSharedCampaigners(
  supabase: DbClient,
  campaignerIds: Array<string>,
  phoneNumber: string,
): Promise<Array<CampaignerRow>> {
  if (!campaignerIds.length) {
    return [];
  }
  // tenant-scope: only rows the tenant's own members' profiles point at.
  const { data, error } = await supabase
    .from("campaigners")
    .select("id, tenant_id, full_name, phone")
    .in("id", campaignerIds)
    .eq("active", true);
  if (error) {
    throw new Error(`tenant staff: shared campaigners: ${error.message}`);
  }
  return (data ?? []).filter((row) => samePhone(row.phone, phoneNumber));
}
