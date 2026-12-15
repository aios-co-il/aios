import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Team members for meeting invitations - filtered by tenant. */
export function useTeamMembersForMeeting(
  tenantId: string | null,
  open: boolean,
) {
  return useQuery({
    queryKey: ["team-members-for-meeting", tenantId],
    queryFn: async () => {
      if (!tenantId) {
        return [];
      }

      const { data: tenantUsersData, error: tenantUsersError } = await supabase
        .from("tenant_users")
        .select("user_id")
        .eq("tenant_id", tenantId);

      if (tenantUsersError) {
        throw tenantUsersError;
      }

      const userIds = (tenantUsersData || [])
        .map((tu) => tu.user_id)
        .filter(Boolean);
      if (userIds.length === 0) {
        return [];
      }

      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", userIds)
        .not("email", "is", null)
        .order("full_name");

      if (profilesError) {
        throw profilesError;
      }

      return (profilesData || []).filter(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- profile rows as returned
        (p: any) => p.email && p.email.trim() !== "",
      );
    },
    enabled: !!tenantId && open,
  });
}
