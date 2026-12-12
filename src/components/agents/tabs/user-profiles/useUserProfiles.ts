import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** A profile being edited: the JSON profile is held as text. */
export type ProfileDraft = {
  id?: string;
  contact_phone: string;
  display_name: string | null;
  profile: string;
};

/**
 * The agent's user profiles (latest interaction first, up to 200), saving a
 * draft in the current tenant, and deleting a profile.
 */
export function useUserProfiles(
  agentId: string,
  tenantId: string | null | undefined,
  onSaved: () => void,
) {
  const qc = useQueryClient();
  const listKey = ["agent-user-profiles", agentId];

  const list = useQuery({
    queryKey: listKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agent_user_profiles")
        .select("*")
        .eq("agent_id", agentId)
        .order("last_interaction_at", { ascending: false, nullsFirst: false })
        .limit(200);
      if (error) {
        throw error;
      }
      return data ?? [];
    },
  });

  const save = useMutation({
    mutationFn: async (p: ProfileDraft) => {
      if (!tenantId) {
        throw new Error("חסר ארגון");
      }
      const payload = {
        tenant_id: tenantId,
        agent_id: agentId,
        contact_phone: p.contact_phone,
        display_name: p.display_name || null,
        profile:
          typeof p.profile === "string"
            ? JSON.parse(p.profile || "{}")
            : p.profile,
      };
      if (p.id) {
        const { error } = await supabase
          .from("agent_user_profiles")
          .update(payload)
          .eq("id", p.id);
        if (error) {
          throw error;
        }
      } else {
        const { error } = await supabase
          .from("agent_user_profiles")
          .insert(payload);
        if (error) {
          throw error;
        }
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: listKey });
      onSaved();
      toast.success("נשמר");
    },
    onError: (e) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("agent_user_profiles")
        .delete()
        .eq("id", id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: listKey });
      toast.success("נמחק");
    },
  });

  return { list, save, del };
}
