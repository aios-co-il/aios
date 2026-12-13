// Whether the caller may read another user's calendar (shared calendars).
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** Throws unless the caller reads their own calendar or holds view access to the target's. */
export async function assertCalendarAccess(
  supabaseClient: SupabaseClient,
  userId: string,
  targetUserId: string | undefined,
): Promise<void> {
  if (!targetUserId || targetUserId === userId) {
    return;
  }
  const { data: hasAccess, error: accessError } = await supabaseClient.rpc(
    "user_has_calendar_access",
    {
      _accessor_user_id: userId,
      _owner_user_id: targetUserId,
      _required_permission: "view",
    },
  );
  if (accessError) {
    console.error("Error checking calendar access:", accessError);
    throw new Error("Failed to verify calendar access");
  }
  if (!hasAccess) {
    throw new Error("You do not have permission to view this calendar");
  }
}
