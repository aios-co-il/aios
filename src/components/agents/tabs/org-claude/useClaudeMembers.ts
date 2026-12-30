import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** A member of the org who is not an admin, as tenant_claude_member_list returns them. */
export type ClaudeMember = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  /** The WhatsApp phone they may connect from; null when they are not allowed to connect. */
  phone: string | null;
  connected: boolean;
};

/** Everyone an org admin can let connect their own Claude. Refused for anyone else. */
export function useClaudeMembers(tenantId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["tenant-claude-members", tenantId],
    // Another admin may have changed the list.
    refetchOnMount: "always",
    queryFn: async (): Promise<Array<ClaudeMember>> => {
      const { data, error } = await supabase.rpc("tenant_claude_member_list", {
        p_tenant_id: tenantId,
      });
      if (error) {
        throw error;
      }
      return data;
    },
  });
}

/** Lets a member connect their own Claude from this phone, or stops it when the phone is null. */
export function useSetClaudeMember(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: { userId: string; phone: string | null }) => {
      const member = { p_tenant_id: tenantId, p_user_id: change.userId };
      const { error } =
        change.phone === null
          ? await supabase.rpc("tenant_claude_member_remove", member)
          : await supabase.rpc("tenant_claude_member_save", {
              ...member,
              p_phone: change.phone,
            });
      if (error) {
        throw error;
      }
    },
    onSuccess: (_, { phone }) => {
      toast.success(
        phone === null
          ? "ההרשאה בוטלה וה-Claude של המשתמש הופסק"
          : "ההרשאה נשמרה. החיבור עצמו נעשה באזור האישי של המשתמש",
      );
      return queryClient.invalidateQueries({
        queryKey: ["tenant-claude-members", tenantId],
      });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}

/** The phone an admin set for the signed-in member in this org, or null when they set none. */
export function useMyClaudePhone(
  tenantId: string | null | undefined,
  userId: string | null | undefined,
) {
  return useQuery({
    queryKey: ["tenant-claude-members", tenantId, "mine", userId],
    // An admin allows or stops the member from another session.
    refetchOnMount: "always",
    queryFn:
      tenantId && userId
        ? async () => {
            const { data, error } = await supabase
              .from("tenant_claude_members")
              .select("phone")
              .eq("tenant_id", tenantId)
              .eq("user_id", userId)
              .maybeSingle();
            if (error) {
              throw error;
            }
            return data?.phone ?? null;
          }
        : skipToken,
  });
}
