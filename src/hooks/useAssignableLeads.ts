import { useQuery } from "@tanstack/react-query";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { supabase } from "@/integrations/supabase/client";
import { excludeArchivedLeads } from "@/lib/leadArchive";
import { leadSearchFilter } from "@/lib/recordingAssignment";

const MAX_LEADS = 50;

/**
 * The active organization's own leads that match the search, newest first.
 * An organization can have thousands, so the server searches and returns a page.
 * RLS remains the final authority over the returned rows.
 */
export function useAssignableLeads(search: string, enabled: boolean) {
  const { tenantId } = useCurrentTenant();
  const term = useDebouncedValue(search.trim());

  return useQuery({
    queryKey: ["assignable-leads", tenantId, term],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }
      let query = excludeArchivedLeads(
        supabase
          .from("leads")
          .select("id, contact_name, company_name, phone")
          .eq("tenant_id", tenantId),
      );
      if (term) {
        query = query.or(leadSearchFilter(term));
      }
      const { data, error } = await query
        .order("created_at", { ascending: false })
        .limit(MAX_LEADS);
      if (error) {
        throw error;
      }
      return data;
    },
    enabled: enabled && !!tenantId,
  });
}
