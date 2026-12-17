/** Whether a slug lookup cache invalidation is needed after an auth event. */
export function tenantSlugLookupUserChanged(
  previousUserId: string | null | undefined,
  nextUserId: string | null | undefined,
): boolean {
  return (previousUserId ?? null) !== (nextUserId ?? null);
}
