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
  /** While none is set: the phone AIOS already holds for them in this org, to be approved. */
  known_phone: string | null;
  /** Where it is from: "staff" (the org's staff records) or "profile" (typed by the member). */
  known_source: string | null;
  is_owner: boolean;
  is_admin: boolean;
};

/** What an admin should know before approving a phone that nobody approved yet. */
export function knownPhoneNote(member: Pick<MemberPhone, "known_source">) {
  return member.known_source === "profile"
    ? "מהפרופיל האישי, המשתמש הקליד בעצמו. עוד לא אושר"
    : "מרשימת הצוות של הארגון. עוד לא אושר";
}

/** Every member of the org, owners first. Refused for anyone but an org admin. */
export function useMemberPhones(tenantId: string, enabled = true) {
  return useQuery({
    enabled,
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
      // Clearing or changing a phone also closes the earlier one on the saved connections.
      return Promise.all(
        ["tenant-member-phones", "tenant-claude-settings"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key, tenantId] }),
        ),
      );
    },
    onError: (e: Error) => toast.error(`השמירה נכשלה: ${e.message}`),
  });
}
