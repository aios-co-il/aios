import type { PlaceholderDataFunction, QueryKey } from "@tanstack/react-query";

/**
 * React Query placeholderData that keeps the previous result only when it came
 * from the same tenant as the active query key (tenant id at `tenantKeyIndex`).
 */
export function placeholderDataForTenantInQueryKey<
  T,
  TQueryKey extends QueryKey = QueryKey,
>(
  tenantId: string | null | undefined,
  tenantKeyIndex = 1,
): PlaceholderDataFunction<T, Error, T, TQueryKey> {
  return (previous, previousQuery) =>
    previousQuery?.queryKey[tenantKeyIndex] === tenantId ? previous : undefined;
}
