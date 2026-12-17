/** How often org Carmen settings refresh for collaborators with the screen open. */
export const CARMEN_SETTINGS_REFETCH_MS = 60 * 1000;

/** Overrides global App defaults so collaborators see pack/skin changes without reload. */
export function carmenCollaborationQueryOptions() {
  return {
    refetchInterval: CARMEN_SETTINGS_REFETCH_MS,
    refetchIntervalInBackground: false as const,
    refetchOnMount: true as const,
  };
}
