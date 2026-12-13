// deno-lint-ignore-file no-explicit-any
/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase Edge client is dynamically imported. */

/**
 * Throws unless the signed-in user may book on the target user's calendar;
 * their own calendar needs no check.
 */
export async function assertCanBook(
  supabaseClient: any,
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
      _required_permission: "book",
    },
  );

  if (accessError) {
    console.error("Error checking calendar access:", accessError);
    throw new Error("Failed to verify calendar access");
  }

  if (!hasAccess) {
    throw new Error(
      "You do not have permission to add events to this calendar",
    );
  }
}
