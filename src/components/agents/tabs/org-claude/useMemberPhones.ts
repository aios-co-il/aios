import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

/** A member of the org, admins included, as tenant_member_phone_list returns them. */
export type MemberPhone = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  /** The WhatsApp phone an admin set for them; null when none is set. */
  phone: string | null;
};

/** Every member of the org with the phone an admin set. Refused for anyone but an org admin. */
export function useMemberPhones(tenantId: string) {
  return useQuery({
    queryKey: ["tenant-member-phones", tenantId],
    // Another admin may have changed the list.
    refetchOnMount: "always",
    queryFn: async (): Promise<Array<MemberPhone>> => {
      const { data, error } = await supabase.rpc("tenant_member_phone_list", {
        p_tenant_id: tenantId,
      });
      if (error) {
        throw error;
      }
      return data;
    },
  });
}

/** Sets a member's phone, or clears it when the phone is null. */
export function useSetMemberPhone(tenantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (change: { userId: string; phone: string | null }) => {
      const member = { p_tenant_id: tenantId, p_user_id: change.userId };
      const { error } =
        change.phone === null
          ? await supabase.rpc("tenant_member_phone_remove", member)
          : await supabase.rpc("tenant_member_phone_save", {
              ...member,
              p_phone: change.phone,
            });
      if (error) {
        throw error;
      }
    },
    onSuccess: (_, { phone }) => {
      toast.success(phone === null ? "המספר נמחק" : "המספר נשמר");
      return queryClient.invalidateQueries({
        queryKey: ["tenant-member-phones", tenantId],
      });
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}
