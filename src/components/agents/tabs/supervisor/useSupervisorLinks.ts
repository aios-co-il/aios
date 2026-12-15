import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { requireTenantId } from "@/lib/requireTenantId";

/** The supervisor's child links, highest priority first. */
export function useSupervisorLinks(agentId: string) {
  return useQuery({
    queryKey: ["agent-supervisors", agentId],
    queryFn: async () => {
      const { data } = await supabase
        .from("agent_supervisors")
        .select(
          "*, child:ai_agents!agent_supervisors_child_agent_id_fkey(id, name, talent)",
        )
        .eq("supervisor_agent_id", agentId)
        .order("priority", { ascending: false });
      return data ?? [];
    },
  });
}

/** Link a child agent to the supervisor in the current tenant. */
export function useAddSupervisorChild(
  agentId: string,
  tenantId: string | null,
  onAdded: () => void,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      childId,
      hint,
    }: {
      childId: string;
      hint: string;
    }) => {
      if (!childId) {
        throw new Error("בחר סוכן");
      }
      const { error } = await supabase.from("agent_supervisors").insert({
        tenant_id: requireTenantId(tenantId),
        supervisor_agent_id: agentId,
        child_agent_id: childId,
        routing_hint: hint || null,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-supervisors", agentId] });
      onAdded();
      toast.success("נוסף");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** Turn a child link on or off, and remove it. */
export function useSupervisorLinkActions(agentId: string) {
  const qc = useQueryClient();
  function reload() {
    return qc.invalidateQueries({ queryKey: ["agent-supervisors", agentId] });
  }

  const toggle = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { error } = await supabase
        .from("agent_supervisors")
        .update({ enabled })
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: reload,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("agent_supervisors")
        .delete()
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: reload,
  });

  return { toggle, remove };
}
