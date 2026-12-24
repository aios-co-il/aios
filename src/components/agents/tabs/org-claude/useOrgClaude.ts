import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** What an org admin saves to connect their own Claude routine to WhatsApp. */
export type OrgClaudeDraft = {
  /** The WhatsApp line it answers on; null for every line of the org. */
  lineId: string | null;
  fireUrl: string;
  fireToken: string;
  wakeWord: string;
  phones: string;
};

/** The phones as the route keeps them: one per line or comma, digits only. */
export function parsePhones(text: string): Array<string> {
  return text
    .split(/[\n,]+/)
    .map((p) => p.replace(/\D/g, ""))
    .filter((p) => p.length >= 9);
}

/** Whether the org has AIOS × Claude switched on (tenant_claude_settings). */
export function useOrgClaudeEnabled(tenantId: string | null) {
  return useQuery({
    queryKey: ["tenant-claude-settings", tenantId],
    queryFn: tenantId
      ? async () => {
          const { data, error } = await supabase
            .from("tenant_claude_settings")
            .select("claude_byo_enabled")
            .eq("tenant_id", tenantId)
            .maybeSingle();
          if (error) {
            throw error;
          }
          return Boolean(data?.claude_byo_enabled);
        }
      : skipToken,
  });
}

/** The org's active gateway lines, the ones an org Claude can answer on. */
export function useOrgClaudeLines(tenantId: string) {
  return useQuery({
    queryKey: ["tenant-claude-settings", tenantId, "lines"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenant_integrations")
        .select("id, display_name")
        .eq("tenant_id", tenantId)
        .eq("integration_type", "manus_wa")
        .eq("is_active", true)
        .order("created_at");
      if (error) {
        throw error;
      }
      return data;
    },
  });
}

/**
 * Turns AIOS × Claude on or off for the org. RLS lets only a super admin write it, in an org
 * they belong to or act in; off stops the org's connectors and its WhatsApp route at once.
 */
export function useSetOrgClaudeEnabled(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const { error } = await supabase
        .from("tenant_claude_settings")
        .upsert(
          { tenant_id: tenantId, claude_byo_enabled: enabled },
          { onConflict: "tenant_id" },
        );
      if (error) {
        throw error;
      }
      return enabled;
    },
    onSuccess: (enabled) => {
      toast.success(
        enabled ? "חיבור Claude פעיל בארגון" : "חיבור Claude כבוי בארגון",
      );
      return queryClient.invalidateQueries({
        queryKey: ["tenant-claude-settings", tenantId],
      });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}

/**
 * Saves the admin's routine (fire URL and token go to Vault through tenant_claude_link_save,
 * never to a table) and then the WhatsApp route (wake word and allowed phones), both for the line.
 */
export function useSaveOrgClaude(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (draft: OrgClaudeDraft) => {
      const p_integration_id = draft.lineId ?? undefined;
      const link = await supabase.rpc("tenant_claude_link_save", {
        p_tenant_id: tenantId,
        p_fire_url: draft.fireUrl.trim(),
        p_fire_token: draft.fireToken.trim(),
        p_integration_id,
      });
      if (link.error) {
        throw link.error;
      }
      const route = await supabase.rpc("tenant_claude_route_save", {
        p_tenant_id: tenantId,
        p_wake_word: draft.wakeWord.trim(),
        p_allowed_phones: parsePhones(draft.phones),
        p_integration_id,
      });
      if (route.error) {
        throw route.error;
      }
      return route.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["tenant-claude-settings", tenantId],
      }),
  });
}
