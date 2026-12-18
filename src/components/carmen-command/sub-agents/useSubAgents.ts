import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** The tenant's agents, oldest first; nothing loads without a tenant. */
export function useTenantAgents(tenantId: string | null) {
  return useQuery({
    queryKey: ["ai-agents", tenantId],
    enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_agents")
        .select("*")
        .eq("tenant_id", tenantId ?? "")
        .order("created_at");
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });
}

/** Create an active agent in the tenant, then hand its id to `onCreated`. */
export function useCreateSubAgent(
  tenantId: string | null,
  onCreated: (id: string) => void,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, talent }: { name: string; talent: string }) => {
      if (!tenantId) {
        throw new Error("אין ארגון פעיל");
      }
      const { data, error } = await supabase
        .from("ai_agents")
        .insert({
          tenant_id: tenantId,
          name: name.trim(),
          talent: talent.trim(),
          engine: "gemini-3-flash",
          active: true,
        })
        .select()
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
      toast.success("הסוכן נוצר");
      onCreated(data.id);
    },
    onError: (e: Error) => toast.error(e?.message ?? String(e)),
  });
}
