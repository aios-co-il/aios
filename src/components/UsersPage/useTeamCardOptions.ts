import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** A sales-person card with the agencies it works for. */
export interface SalesPersonWithAgencies {
  id: string;
  full_name: string;
  agencies: Array<{ id: string; name: string }>;
}

/** The organization's active campaigner and sales-person cards, and each sales person's agencies. */
export function useTeamCardOptions(tenantId: string | null | undefined) {
  const { data: campaigners } = useQuery({
    queryKey: ["campaigners-for-invite", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("campaigners")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .order("full_name");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });

  const { data: salesPeople } = useQuery({
    queryKey: ["sales-people-for-invite", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      const { data, error } = await supabase
        .from("sales_people")
        .select("id, full_name")
        .eq("tenant_id", tenantId)
        .eq("active", true)
        .order("full_name");
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: !!tenantId,
  });

  const { data: salesPeopleWithAgencies } = useQuery({
    queryKey: ["sales-people-with-agencies", tenantId],
    queryFn: () =>
      tenantId ? fetchSalesPeopleWithAgencies(tenantId) : Promise.resolve([]),
    enabled: !!tenantId,
  });

  return { campaigners, salesPeople, salesPeopleWithAgencies };
}

/** Every sales person of the organization with the agencies linked to them. */
async function fetchSalesPeopleWithAgencies(
  tenantId: string,
): Promise<Array<SalesPersonWithAgencies>> {
  const { data, error } = await supabase
    .from("sales_people")
    .select(
      `
          id,
          full_name,
          sales_person_agencies(
            agency_id,
            agencies(id, name)
          )
        `,
    )
    .eq("tenant_id", tenantId);

  if (error) {
    throw error;
  }

  return data.map((sp) => ({
    id: sp.id,
    full_name: sp.full_name,
    agencies: sp.sales_person_agencies
      .map((spa) => spa.agencies)
      .filter((agency): agency is NonNullable<typeof agency> => !!agency),
  }));
}
