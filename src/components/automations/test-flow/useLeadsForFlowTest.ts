import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DateFilter, TestLead } from "./types";

const LEAD_COLUMNS =
  "id, company_name, contact_name, phone, email, source, notes, agency_id, manychat_subscriber_id, status, industry, created_at";

/**
 * The tenant's leads in the date range, newest first (up to 500); when the
 * trigger names a Facebook form, only leads whose notes mention it.
 */
export function useLeadsForFlowTest(
  tenantId: string | null,
  open: boolean,
  dateFilter: DateFilter,
  facebookFormId: string | null,
  facebookFormName: string | null,
) {
  return useQuery({
    queryKey: [
      "leads-for-flow-test",
      tenantId,
      dateFilter.from,
      dateFilter.to,
      facebookFormId,
      facebookFormName,
    ],
    queryFn: async (): Promise<Array<TestLead>> => {
      if (!tenantId) {
        return [];
      }
      let query = supabase
        .from("leads")
        .select(LEAD_COLUMNS)
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: false });
      if (dateFilter.from) {
        query = query.gte("created_at", dateFilter.from);
      }
      if (dateFilter.to) {
        query = query.lt("created_at", dateFilter.to);
      }
      if (facebookFormId || facebookFormName) {
        const orParts: Array<string> = [];
        if (facebookFormId) {
          orParts.push(`notes.ilike.%${facebookFormId}%`);
        }
        if (facebookFormName) {
          orParts.push(`notes.ilike.%Facebook Form: ${facebookFormName}%`);
        }
        query = query.or(orParts.join(","));
      }
      const { data, error } = await query.limit(500);
      if (error) {
        throw error;
      }
      return data || [];
    },
    enabled: open && !!tenantId,
  });
}
