import { useClaudeMembers } from "./useClaudeMembers";
import { useMemberPhones } from "./useMemberPhones";

/** The member a super admin saves a connection for. */
export type ClaudeOwner = {
  userId: string;
  name: string;
  /** The phone an admin set for a member who is not an admin; null for an admin. */
  memberPhone: string | null;
};

/** The org's members who may connect Claude: its admins, and the members on the admin's list. */
export function useClaudeOwners(tenantId: string, enabled = true) {
  const everyone = useMemberPhones(tenantId, enabled);
  const notAdmins = useClaudeMembers(tenantId, enabled);
  const phones = new Map(notAdmins.data?.map((m) => [m.user_id, m.phone]));
  const owners: Array<ClaudeOwner> =
    everyone.data && notAdmins.data
      ? everyone.data
          .filter((m) => m.is_admin || phones.get(m.user_id))
          .map((m) => ({
            userId: m.user_id,
            name: m.full_name || m.email || "משתמש ללא שם",
            // An admin may still be on the members' list from before; their phones are switches.
            memberPhone: m.is_admin ? null : (phones.get(m.user_id) ?? null),
          }))
      : [];
  return { owners, error: everyone.error ?? notAdmins.error };
}
