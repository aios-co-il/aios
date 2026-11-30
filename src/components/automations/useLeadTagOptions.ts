import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { requireTenantId } from "@/lib/requireTenantId";

/** Default color for a tag created from the automation action. */
const NEW_TAG_COLOR = "#3b82f6";

/**
 * The tenant's CRM tags and a mutation that creates one. Shares the
 * `chat-tags` cache with the tag manager, so both stay in sync.
 */
export function useLeadTagOptions(tenantId: string | undefined) {
  const queryClient = useQueryClient();

  const { data: tags = [], isLoading } = useQuery({
    queryKey: ["chat-tags", tenantId],
    queryFn: tenantId ? () => fetchTenantTags(tenantId) : skipToken,
  });

  const createTag = useMutation({
    mutationFn: async (name: string) => {
      const maxSortOrder = Math.max(0, ...tags.map((t) => t.sort_order));
      const { data, error } = await supabase
        .from("chat_tags")
        .insert({
          tenant_id: requireTenantId(tenantId),
          name,
          color: NEW_TAG_COLOR,
          sort_order: maxSortOrder + 1,
        })
        .select("id")
        .single();
      if (error) {
        throw error;
      }
      return data.id;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-tags", tenantId] });
    },
  });

  return { tags, isLoading, createTag };
}

/** The tenant's tags in their display order. */
async function fetchTenantTags(tenantId: string) {
  const { data, error } = await supabase
    .from("chat_tags")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("sort_order", { ascending: true });
  if (error) {
    throw error;
  }
  return data;
}
