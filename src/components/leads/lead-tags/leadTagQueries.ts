import type { QueryClient } from "@tanstack/react-query";

/** Stops in-flight tag reads so they cannot overwrite the optimistic change. */
export async function cancelLeadTagQueries(
  queryClient: QueryClient,
  leadId: string,
  tenantId: string | null | undefined,
) {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: ["lead-tags", leadId] }),
    queryClient.cancelQueries({ queryKey: ["leads-tags-visible", tenantId] }),
    queryClient.cancelQueries({ queryKey: ["leads-tags-table", tenantId] }),
  ]);
}

/** Refetches the lead's tags and every bulk tag map (the Kanban and table use per-page keys). */
export function invalidateLeadTagQueries(
  queryClient: QueryClient,
  leadId: string,
  tenantId: string | null | undefined,
) {
  queryClient.invalidateQueries({ queryKey: ["lead-tags", leadId] });
  queryClient.invalidateQueries({
    queryKey: ["leads-tags-visible", tenantId],
  });
  queryClient.invalidateQueries({
    queryKey: ["leads-tags-table", tenantId],
  });
}
