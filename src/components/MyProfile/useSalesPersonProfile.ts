import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchSalesPersonAgencies } from "./profileAgencies";

/** A sales person's own row, agencies and leads. */
export function useSalesPersonProfile(
  salesPersonId: string | null | undefined,
) {
  const { data: salesPerson } = useQuery({
    queryKey: ["my-sales-person", salesPersonId],
    queryFn: salesPersonId ? () => fetchSalesPerson(salesPersonId) : skipToken,
  });
  const { data: agencies } = useQuery({
    queryKey: ["my-sales-person-agencies", salesPersonId],
    queryFn: salesPersonId
      ? () => fetchSalesPersonAgencies(salesPersonId)
      : skipToken,
  });
  const { data: leads } = useQuery({
    queryKey: ["my-sales-leads", salesPersonId],
    queryFn: salesPersonId ? () => fetchLeads(salesPersonId) : skipToken,
  });
  return { salesPerson, agencies, leads };
}

export type SalesLead = Awaited<ReturnType<typeof fetchLeads>>[number];

/** Read the sales_people row directly rather than through the profile's embed. */
async function fetchSalesPerson(salesPersonId: string) {
  const { data, error } = await supabase
    .from("sales_people")
    .select("id, full_name, email, phone, folder_link, active, notes")
    .eq("id", salesPersonId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}

/** Read the sales person's leads, newest first. */
async function fetchLeads(salesPersonId: string) {
  const { data, error } = await supabase
    .from("leads")
    .select(
      `
          *,
          agencies (name)
        `,
    )
    .eq("sales_person_id", salesPersonId)
    .order("created_at", { ascending: false });
  if (error) {
    throw error;
  }
  return data;
}
