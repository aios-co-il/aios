import { skipToken, useQuery } from "@tanstack/react-query";
import { useOptionalTenant } from "@/contexts/TenantContext";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { customNameQueryKey, loadCustomDisplayName } from "./personaQueries";

/** The signed-in user's personal display name override in the current org, or null. */
export function usePersonalDisplayName() {
  const tenantId = useOptionalTenant()?.currentTenantId;
  const { userId } = useCurrentUser();
  const customName = useQuery({
    queryKey: customNameQueryKey(tenantId, userId),
    staleTime: 30 * 60 * 1000,
    queryFn:
      tenantId && userId
        ? () => loadCustomDisplayName(tenantId, userId)
        : skipToken,
  });
  return customName.data ?? null;
}
