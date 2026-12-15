import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's suppliers by name, loaded while the dialog is open. */
export function useInvoiceSuppliers(
  tenantId: string | null | undefined,
  open: boolean,
) {
  const { data: suppliers = [] } = useQuery({
    queryKey: ["suppliers-for-invoices", tenantId],
    queryFn: open && tenantId ? () => fetchSuppliers(tenantId) : skipToken,
  });

  return suppliers;
}

/** The tenant's suppliers ordered by name. */
async function fetchSuppliers(tenantId: string) {
  const { data, error } = await supabase
    .from("suppliers")
    .select("id, name, email")
    .eq("tenant_id", tenantId)
    .order("name");
  if (error) {
    throw error;
  }
  return data;
}
