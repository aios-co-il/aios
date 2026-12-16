// An incoming message tags its chat with the tenant's "unread" tag (a tag
// named לא נקרא or unread), so the chat list shows it until someone reads it.
import type { WebhookCall } from "./request/webhook-call.ts";

/** The chat the tag goes on: exactly one of these. */
export type TagTarget =
  | { group_id: string }
  | { client_id: string }
  | { lead_id: string }
  | { sender_phone: string };

/** Adds the unread tag to the chat; a tenant without that tag gets none. */
export async function tagUnread(
  call: WebhookCall,
  target: TagTarget,
): Promise<void> {
  const { supabaseClient, tenantId, connectionUserId } = call;
  if (!connectionUserId) {
    return;
  }
  const { data: unreadTag } = await supabaseClient
    .from("chat_tags")
    .select("id")
    .eq("tenant_id", tenantId)
    .or("name.ilike.%לא נקרא%,name.ilike.%unread%")
    .maybeSingle();

  if (!unreadTag) {
    return;
  }

  // Upsert to avoid duplicates
  const { error: tagError } = await supabaseClient
    .from("chat_contact_tags")
    .upsert(
      {
        tag_id: unreadTag.id,
        user_id: connectionUserId,
        tenant_id: tenantId,
        ...target,
      },
      {
        onConflict: "tag_id,user_id,client_id,lead_id,group_id,sender_phone",
        ignoreDuplicates: true,
      },
    );
  if (tagError) {
    console.error("❌ Failed to tag chat unread:", tagError);
  }
}
