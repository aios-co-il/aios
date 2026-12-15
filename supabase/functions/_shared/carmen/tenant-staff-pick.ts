import type { CampaignerRow } from "./tenant-staff.ts";

/** One membership of the tenant: a user and a role. */
export type Membership = { user_id: string; role: string };

/** A member's profile that points at a campaigner row. */
export type MemberProfile = {
  id: string;
  full_name: string | null;
  campaigner_id: string;
};

/** The member whose campaigner row matched, preferring a manager. */
export function pickProfile(
  profiles: Array<MemberProfile>,
  memberships: Array<Membership>,
  candidates: Array<CampaignerRow>,
  managerRoles: Set<string>,
): MemberProfile | undefined {
  const ids = new Set(candidates.map((row) => row.id));
  const matched = profiles.filter((row) => ids.has(row.campaigner_id));
  return (
    matched.find((row) =>
      memberships.some((m) => m.user_id === row.id && managerRoles.has(m.role)),
    ) ?? matched[0]
  );
}

/** The member's strongest role: a manager role, else campaigner, else any. */
export function pickMembership(
  memberships: Array<Membership>,
  userId: string,
  managerRoles: Set<string>,
): Membership | null {
  const own = memberships.filter((row) => row.user_id === userId);
  return (
    own.find((row) => managerRoles.has(row.role)) ??
    own.find((row) => row.role === "campaigner") ??
    own[0] ??
    null
  );
}
