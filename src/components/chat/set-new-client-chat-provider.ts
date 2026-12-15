/**
 * Sets the chat provider on a client just created from an unknown contact.
 * RLS hides a row the caller may not update (e.g. an SEO-only member's
 * non-SEO client) without an error, so the updated row count decides.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

type ChatProvider =
  Database["public"]["Tables"]["clients"]["Update"]["active_chat_provider"];

/** True when the provider was stored on the client; warns the user otherwise. */
export async function setNewClientChatProvider(
  sb: Pick<SupabaseClient<Database>, "from">,
  target: { tenantId: string; clientId: string; provider: ChatProvider },
): Promise<boolean> {
  const { data: updatedRows, error } = await sb
    .from("clients")
    .update({ active_chat_provider: target.provider })
    .eq("id", target.clientId)
    .eq("tenant_id", target.tenantId)
    .select("id");
  const saved = !error && !!updatedRows?.length;
  if (!saved) {
    console.error("Chat provider not saved on new client", {
      clientId: target.clientId,
      error: error ?? "no row updated",
    });
    toast.warning(
      "הלקוח נוצר, אבל ספק הצ'אט לא נשמר. יש לבחור אותו בכרטיס הלקוח.",
    );
  }
  return saved;
}
