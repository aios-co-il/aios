import type { QueryClient } from "@tanstack/react-query";

/**
 * Reloads what the Clients screen lists after a client was opened. A
 * campaigner's list is cut to the clients assigned to them, which is a query
 * of its own: without it the client they just opened stays hidden until the
 * page reloads, and they open it again.
 */
export function refreshClientLists(
  queryClient: QueryClient,
  tenantId: string | null | undefined,
): void {
  void queryClient.invalidateQueries({ queryKey: ["clients", tenantId] });
  void queryClient.invalidateQueries({ queryKey: ["campaigner-client-ids"] });
}
