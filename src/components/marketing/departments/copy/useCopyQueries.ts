import type { AgencyRow, ClientRow } from "./types";
import {
  type MarketingClientFilter,
  applyClientFilter,
} from "@/components/marketing/clientFilter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { readCopyDepartmentItems } from "../../copyPayload";
import { supabase } from "@/integrations/supabase/client";

/** Copy projects, clients and agencies, and a refresh that also reloads the creative list. */
export function useCopyQueries(
  tenantId: string,
  clientFilter: MarketingClientFilter,
) {
  const queryClient = useQueryClient();
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["copy-department-items", clientFilter, tenantId],
    queryFn: () => loadCopyItems(tenantId, clientFilter),
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["copy-department-clients", tenantId],
    queryFn: () => loadClients(tenantId),
  });
  const { data: agencies = [] } = useQuery({
    queryKey: ["copy-department-agencies", tenantId],
    queryFn: () => loadAgencies(tenantId),
  });

  /** Reloads the copy projects and the creative department's items. */
  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["copy-department-items", clientFilter, tenantId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["creative-department-items"],
      }),
    ]);
  }

  return { items, isLoading, clients, agencies, refresh };
}

/** The copy projects of the filter, oldest update last. */
async function loadCopyItems(
  tenantId: string,
  clientFilter: MarketingClientFilter,
) {
  let query = supabase
    .from("marketing_work_items")
    .select(
      "id,title,status,payload,current_stage_id,target_channel,client_id,created_at,updated_at",
    )
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });
  query = applyClientFilter(query, clientFilter);
  const [{ data, error }, { data: copyStages, error: stageError }] =
    await Promise.all([
      query,
      supabase
        .from("marketing_pipeline_stages")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("stage_type", "copy"),
    ]);
  if (error) {
    throw error;
  }
  if (stageError) {
    throw stageError;
  }
  const copyStageIds = new Set((copyStages ?? []).map((stage) => stage.id));
  return readCopyDepartmentItems(data ?? [], copyStageIds);
}

/** The tenant's active clients. */
async function loadClients(tenantId: string) {
  const { data, error } = await supabase
    .from("clients")
    .select("id,name,agency_id,website,attachments")
    .eq("tenant_id", tenantId)
    .eq("status", "active")
    .order("name");
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<ClientRow>;
}

/** The tenant's agencies. */
async function loadAgencies(tenantId: string) {
  const { data, error } = await supabase
    .from("agencies")
    .select("id,name")
    .eq("tenant_id", tenantId)
    .order("name");
  if (error) {
    throw error;
  }
  return (data ?? []) as Array<AgencyRow>;
}
