import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's invoices for the chosen status, and the lists an invoice links to. */
export function useInvoiceIntakeData(
  tenantId: string | null | undefined,
  statusFilter: string,
) {
  const qc = useQueryClient();

  const { data: invoices, isLoading } = useQuery({
    queryKey: ["invoice-uploads", tenantId, statusFilter],
    queryFn: tenantId ? () => fetchInvoices(tenantId, statusFilter) : skipToken,
  });

  const { data: suppliers } = useQuery({
    queryKey: ["accounting-suppliers-list", tenantId],
    queryFn: tenantId ? () => fetchSuppliers(tenantId) : skipToken,
  });

  const { data: clients } = useQuery({
    queryKey: ["accounting-clients-list", tenantId],
    queryFn: tenantId ? () => fetchClients(tenantId) : skipToken,
  });

  const { data: agencies } = useQuery({
    queryKey: ["accounting-agencies-list", tenantId],
    queryFn: tenantId ? () => fetchAgencies(tenantId) : skipToken,
  });

  /** Reloads every status view of the tenant's invoices. */
  function refreshInvoices() {
    qc.invalidateQueries({ queryKey: ["invoice-uploads", tenantId] });
  }

  return {
    invoices,
    isLoading,
    suppliers: suppliers || [],
    clients: clients || [],
    agencies: agencies || [],
    refreshInvoices,
  };
}

/** Data and refresh callback the invoice list renders from. */
export type InvoiceIntakeData = ReturnType<typeof useInvoiceIntakeData>;

/** Newest invoices first, narrowed to one status unless "all" is chosen. */
async function fetchInvoices(tenantId: string, statusFilter: string) {
  let q = supabase
    .from("invoice_uploads")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });
  if (statusFilter !== "all") {
    q = q.eq("status", statusFilter);
  }
  const { data, error } = await q;
  if (error) {
    throw error;
  }
  return data || [];
}

// The lookup lists ignore read errors and fall back to an empty list, as before the split.

/** The tenant's suppliers. */
async function fetchSuppliers(tenantId: string) {
  const { data } = await supabase
    .from("suppliers")
    .select("id, name")
    .eq("tenant_id", tenantId);
  return data || [];
}

/** The tenant's clients with their agency. */
async function fetchClients(tenantId: string) {
  const { data } = await supabase
    .from("clients")
    .select("id, name, agency_id")
    .eq("tenant_id", tenantId);
  return data || [];
}

/** The tenant's agencies. */
async function fetchAgencies(tenantId: string) {
  const { data } = await supabase
    .from("agencies")
    .select("id, name")
    .eq("tenant_id", tenantId);
  return data || [];
}
