import type { ProfileAgency } from "./profileAgencies";

/** Both agency lists, one entry per id; a later list's entry wins. */
export function mergeAgencies(
  ...lists: Array<Array<ProfileAgency>>
): Array<ProfileAgency> {
  const byId = new Map<string, ProfileAgency>();
  for (const agency of lists.flat()) {
    byId.set(agency.id, agency);
  }
  return Array.from(byId.values());
}
