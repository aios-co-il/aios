import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CreativeItem } from "@/components/marketing/departments/creative/types";

/** The selected project's client with its website, industry, notes and files. */
export function useSelectedClient(
  selected: CreativeItem | null,
  tenantId: string,
) {
  const clientId = selected?.client_id;
  const { data: selectedClient } = useQuery({
    queryKey: ["creative-client", clientId, tenantId],
    queryFn: clientId ? () => loadClient(clientId, tenantId) : skipToken,
  });
  return selectedClient;
}

/** One client of the tenant with its website, industry, notes and files. */
async function loadClient(clientId: string, tenantId: string) {
  const { data, error } = await supabase
    .from("clients")
    .select("id,name,website,industry,notes,attachments")
    .eq("id", clientId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data as {
    id: string;
    name: string;
    website: string | null;
    industry: string | null;
    notes: string | null;
    attachments: unknown;
  } | null;
}
