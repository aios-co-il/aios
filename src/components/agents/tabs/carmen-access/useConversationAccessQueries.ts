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

/** The tenant's clients, agencies, client-group links and WhatsApp identities. */
function useTenantAccessRows(tenantId: string | null | undefined) {
  const { data: clients } = useQuery({
    queryKey: ["carmen-access-clients", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("clients")
            .select("id, name, whatsapp_group_id, agency_id")
            .eq("tenant_id", tenantId)
            .order("name");
          return data || [];
        }
      : skipToken,
  });

  const { data: agencies } = useQuery({
    queryKey: ["carmen-access-agencies", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("agencies")
            .select("id, name")
            .eq("tenant_id", tenantId)
            .order("name");
          return data || [];
        }
      : skipToken,
  });

  const { data: clientGroupAccess } = useQuery({
    queryKey: ["carmen-client-group-access", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("carmen_client_group_access")
            .select("*")
            .eq("tenant_id", tenantId);
          return data || [];
        }
      : skipToken,
  });

  const { data: identities } = useQuery({
    queryKey: ["carmen-identities", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data } = await supabase
            .from("carmen_whatsapp_identities")
            .select(
              "id, phone, display_name, status, surfaces, dev_escalation_tier, entity_type, relationship_note",
            )
            .eq("tenant_id", tenantId)
            .order("display_name");
          return data || [];
        }
      : skipToken,
  });

  return { clients, agencies, clientGroupAccess, identities };
}
