import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AccessRow } from "./claudeAccess";
import { approvePhones } from "./useClaudeAccess";
import type { ClaudeOwner } from "./useClaudeOwners";

/** What an org admin saves to connect their own Claude routine to WhatsApp. */
export type OrgClaudeDraft = {
  /** The WhatsApp line it answers on; null for every line of the org. */
  lineId: string | null;
  fireUrl: string;
  fireToken: string;
  wakeWord: string;
  /** The members the admin switched on or off, by user id; the rest keep the default. */
  access: Record<string, boolean>;
  /** The member it is saved for, by a super admin; null for the signed-in user. */
  owner: ClaudeOwner | null;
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
 * Saves a routine (fire URL and token go to Vault, never to a table) and its WhatsApp route (wake
 * word and allowed phones) for the line, both or neither: the user's own, or that of the member a
 * super admin chose.
 */
export function useSaveOrgClaude(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      draft,
      phones,
      approve,
    }: {
      draft: OrgClaudeDraft;
      /** Null keeps the phones the connection already has. */
      phones: Array<string> | null;
      /** The members being allowed, whose phones the admin approves by saving. */
      approve: ReadonlyArray<AccessRow>;
    }) => {
      await approvePhones(tenantId, approve);
      const { data, error } = await supabase.rpc(
        "tenant_claude_connection_save",
        {
          p_tenant_id: tenantId,
          p_fire_url: draft.fireUrl.trim(),
          p_fire_token: draft.fireToken.trim(),
          p_wake_word: draft.wakeWord.trim(),
          p_allowed_phones: phones ?? undefined,
          p_integration_id: draft.lineId ?? undefined,
          p_for_user_id: draft.owner?.userId ?? undefined,
        },
      );
      if (error) {
        throw error;
      }
      return data;
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
    onSettled: () =>
      Promise.all(
        [
          "tenant-member-phones",
          "tenant-claude-settings",
          "tenant-claude-members",
        ].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, tenantId] }),
        ),
      ),
  });
}
