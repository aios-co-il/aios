import { useMemo } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  decodePrivatePhoneRows,
  mergePrivatePhoneAllowlist,
} from "@/lib/carmenPrivatePhoneAllowlist";
import {
  fetchCarmenManusGroups,
  fetchManusGroupsSyncInfo,
} from "@/lib/carmenManusGroups";
import {
  fetchCarmenAutomationConfig,
  type ManusGroupRow,
} from "@/lib/carmenAccessAutomation";
import { useTenantAccessRows } from "./useTenantAccessRows";

export type ConversationAccessQueries = ReturnType<
  typeof useConversationAccessQueries
>;

/** Every read the conversation-access tab needs, keyed by tenant and agent. */
export function useConversationAccessQueries(
  tenantId: string | null | undefined,
  agentId: string,
) {
  const policyKey = ["carmen-access-policy", tenantId, agentId];

  const { data: policy, isLoading: policyLoading } = useQuery({
    queryKey: policyKey,
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("carmen_access_policies")
            .select("*")
            .eq("tenant_id", tenantId)
            .eq("agent_id", agentId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return data;
        }
      : skipToken,
  });

  const { data: manusGroups, isLoading: groupsLoading } = useQuery<
    Array<ManusGroupRow>
  >({
    queryKey: ["carmen-manus-groups", tenantId],
    queryFn: tenantId ? () => fetchCarmenManusGroups(tenantId) : skipToken,
  });

  const { data: manusSyncInfo } = useQuery({
    queryKey: ["carmen-manus-sync-info", tenantId],
    queryFn: tenantId ? () => fetchManusGroupsSyncInfo(tenantId) : skipToken,
  });

  const manusGroupIdSet = useMemo(
    () => new Set((manusGroups || []).map((g) => g.id)),
    [manusGroups],
  );

  const { clients, agencies, clientGroupAccess, identities } =
    useTenantAccessRows(tenantId);

  const { data: automationCfg, isLoading: automationLoading } = useQuery({
    queryKey: ["carmen-automation-cfg", tenantId, agentId],
    queryFn:
      tenantId && agentId
        ? () => fetchCarmenAutomationConfig(tenantId, agentId)
        : skipToken,
  });

  const policyPhones = useMemo(
    () => decodePrivatePhoneRows(policy?.private_phones),
    [policy?.private_phones],
  );

  const mergedPhones = useMemo(
    () =>
      mergePrivatePhoneAllowlist({
        policyPhones,
        identities,
        automationPhones: automationCfg?.carmen_allowed_phones,
        // An empty saved list is seeded from the identities (useAutomationSeed).
        savedPolicy: policyPhones.length > 0,
      }),
    [policyPhones, identities, automationCfg?.carmen_allowed_phones],
  );

  return {
    policyKey,
    policy,
    policyLoading,
    manusGroups,
    groupsLoading,
    manusSyncInfo,
    manusGroupIdSet,
    clients,
    agencies,
    clientGroupAccess,
    identities,
    automationCfg,
    automationLoading,
    policyPhones,
    mergedPhones,
  };
}
