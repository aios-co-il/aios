import { skipToken, useQuery } from "@tanstack/react-query";
import { fetchCarmenAgent } from "@/lib/carmenAgent";
import { carmenCollaborationQueryOptions } from "@/lib/carmenSettingsQueryOptions";

/** One Carmen `ai_agents` row per organization, shared by skins and identity hooks. */
export function carmenAgentQueryKey(tenantId: string | null | undefined) {
  return ["carmen-agent", tenantId] as const;
}

export function useCarmenAgentQuery(tenantId: string | null | undefined) {
  return useQuery({
    queryKey: carmenAgentQueryKey(tenantId),
    ...carmenCollaborationQueryOptions(),
    queryFn: tenantId
      ? () => fetchCarmenAgent(tenantId, { activeOnly: false })
      : skipToken,
  });
}
