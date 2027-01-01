import type { TalksAsker } from "../_shared/carmen/org-brief/today.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { PhoneCaller } from "./caller.ts";

/**
 * The user behind a team member on the line, for what they may be told of today's conversations.
 * Never anyone's private chats: only the number they call from says who they are.
 */
export async function phoneTalksAsker(
  db: Pick<DbClient, "from">,
  caller: PhoneCaller,
): Promise<TalksAsker | null> {
  if (!caller.campaignerId) {
    return null;
  }
  // tenant-scope: the campaigner row was matched inside the line's own org (caller.ts).
  const { data, error } = await db
    .from("profiles")
    .select("id")
    .eq("campaigner_id", caller.campaignerId)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("[carmen-phone] caller user read failed", error.message);
  }
  return data ? { userId: data.id, sharedOnly: true } : null;
}
