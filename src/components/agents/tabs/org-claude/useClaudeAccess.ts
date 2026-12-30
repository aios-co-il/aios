import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AccessRow } from "./claudeAccess";

/** A saved connection whose phones the signed-in user may change. */
export type ClaudeConnection = {
  link_id: string;
  /** Whose Claude it is. */
  user_id: string;
  /** The WhatsApp line it answers on; null for every line of the org. */
  integration_id: string | null;
  wake_word: string;
  allowed_phones: Array<string>;
  /** False when another connection took over; its routine is still saved. */
  active: boolean;
};

/** The admin's own connections; for a super admin, those of every admin of the org. */
export function useClaudeConnections(tenantId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["tenant-claude-settings", tenantId, "connections"],
    queryFn: async (): Promise<Array<ClaudeConnection>> => {
      const { data, error } = await supabase.rpc("tenant_claude_connections", {
        p_tenant_id: tenantId,
      });
      if (error) {
        throw error;
      }
      return data;
    },
  });
}

/**
 * Sets the phones the admin is opening as their members' own, where nobody approved them yet: the
 * database opens only an approved phone.
 */
export async function approvePhones(
  tenantId: string,
  rows: ReadonlyArray<AccessRow>,
): Promise<void> {
  for (const row of rows) {
    if (row.approved || !row.userId || !row.phone) {
      continue;
    }
    const { error } = await supabase.rpc("tenant_member_phone_save", {
      p_tenant_id: tenantId,
      p_user_id: row.userId,
      p_phone: row.phone,
    });
    if (error) {
      throw error;
    }
  }
}

/** Opens or closes one phone on a saved connection; its routine and other phones stay. */
export function useSetPhoneAllowed(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: {
      linkId: string;
      row: AccessRow & { phone: string };
      allowed: boolean;
    }) => {
      if (change.allowed) {
        await approvePhones(tenantId, [change.row]);
      }
      const { error } = await supabase.rpc("tenant_claude_phone_set", {
        p_tenant_id: tenantId,
        p_link_id: change.linkId,
        p_phone: change.row.phone,
        p_allowed: change.allowed,
      });
      if (error) {
        throw error;
      }
    },
    onSuccess: (_, { row, allowed }) => {
      toast.success(`${row.name}: ${allowed ? "מורשה" : "חסום"}`);
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
    // Also after a failure: the phone may be approved and the connection not changed.
    onSettled: () =>
      Promise.all(
        ["tenant-member-phones", "tenant-claude-settings"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, tenantId] }),
        ),
      ),
  });
}
