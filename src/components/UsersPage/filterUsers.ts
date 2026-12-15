import type { OrganizationUser } from "./useOrganizationUsers";

/** The member list's agency filter and search text. */
export interface UserFilterValues {
  agencyFilter: string;
  searchTerm: string;
}

/** Members matching the agency filter and the name or email search, each once. */
export function filterUsers(
  users: Array<OrganizationUser>,
  { agencyFilter, searchTerm }: UserFilterValues,
): Array<OrganizationUser> {
  const seen = new Set<string>();
  const term = searchTerm.trim().toLowerCase();
  return users.filter((user) => {
    if (agencyFilter !== "all" && !user.agency_ids?.includes(agencyFilter)) {
      return false;
    }
    if (term) {
      const hay = `${user.full_name || ""} ${user.email || ""}`.toLowerCase();
      if (!hay.includes(term)) {
        return false;
      }
    }
    if (seen.has(user.id)) {
      return false;
    }
    seen.add(user.id);
    return true;
  });
}
