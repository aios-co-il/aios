/** How often org Carmen settings refresh for other signed-in users (pack, skin URLs). */
export const CARMEN_SETTINGS_REFETCH_MS = 30 * 60 * 1000;

/** Overrides global App defaults so collaborators see pack/skin changes without reload. */
export function carmenCollaborationQueryOptions() {
  return {
    refetchInterval: CARMEN_SETTINGS_REFETCH_MS,
    refetchOnMount: true as const,
  };
}
