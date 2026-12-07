import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ACKS_KEY,
  useAcknowledge,
  useCampaignerTask,
} from "./useUnconnectedActions";
import {
  acknowledgementKey,
  unconnectedClients,
  type UnconnectedClient,
  type UnconnectedSnapshot,
} from "./unconnectedTables";

/** A dashboard client, with what a campaigner's task needs. */
export type UnconnectedClientMeta = {
  id: string;
  name: string;
  agency_id: string | null;
  client_team?: Array<ClientTeamMember> | null;
};

/** A campaigner on the client's team, as the dashboard's client query reads it. */
export type ClientTeamMember = {
  campaigner_id: string | null;
  campaigners?: { full_name?: string | null } | null;
};

/**
 * The dashboard's not-connected list for these clients, with "mark as fine"
 * and "task for the campaigner" actions.
 */
export function usePulseUnconnected(
  tenantId: string | null,
  snapshots: Array<UnconnectedSnapshot>,
  clientIds: Array<string>,
) {
  const tables = useClientReportTables(clientIds);
  const acknowledged = useAcknowledged(tenantId);
  const acknowledge = useAcknowledge(tenantId);
  const createTask = useCampaignerTask(tenantId);

  const clients: Array<UnconnectedClient> = unconnectedClients(
    snapshots,
    tables.data ?? [],
    acknowledged.data ?? new Set(),
  );
  return {
    clients,
    loading: tables.isLoading || acknowledged.isLoading,
    acknowledge,
    createTask,
  };
}

/** Every report table of the clients, to tell off, Analytics-only and none apart. */
function useClientReportTables(clientIds: Array<string>) {
  return useQuery({
    queryKey: ["pulse-unconnected-tables", clientIds.join(",")],
    queryFn: clientIds.length
      ? async () => {
          const { data, error } = await supabase
            .from("crm_tables")
            .select("client_id, integration_type, campaign_active")
            .in("client_id", clientIds)
            .not("integration_type", "is", null);
          if (error) {
            throw error;
          }
          return data ?? [];
        }
      : skipToken,
    staleTime: 60_000,
  });
}

/** The org's marks, as client:kind keys. */
function useAcknowledged(tenantId: string | null) {
  return useQuery({
    queryKey: [ACKS_KEY, tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("pulse_connection_acknowledgements")
            .select("client_id, kind")
            .eq("tenant_id", tenantId);
          if (error) {
            throw error;
          }
          return new Set(
            (data ?? []).map((row) =>
              acknowledgementKey(row.client_id, row.kind),
            ),
          );
        }
      : skipToken,
    staleTime: 60_000,
  });
}

/** The client's campaigner: the first one on its team. */
export function clientCampaigner(
  meta: UnconnectedClientMeta,
): ClientTeamMember | null {
  return meta.client_team?.find((member) => member.campaigner_id) ?? null;
}
