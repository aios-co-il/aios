import { skipToken, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const CHAT_PROVIDERS = [
  "manychat",
  "green_api",
  "manus_wa",
  "meta_whatsapp",
] as const;
type ChatProvider = (typeof CHAT_PROVIDERS)[number];

/** The organization's active chat provider, for a contact made from a chat. */
export function useConvertChatProvider(
  tenantId: string | null | undefined,
  open: boolean,
): ChatProvider | null | undefined {
  const { data } = useQuery({
    queryKey: ["active-chat-provider-for-convert", tenantId],
    queryFn: tenantId && open ? () => fetchProvider(tenantId) : skipToken,
  });
  return data;
}

/** Reads one active provider; null when none is active or the read fails. */
async function fetchProvider(tenantId: string): Promise<ChatProvider | null> {
  const { data, error } = await supabase
    .from("tenant_integrations")
    .select("integration_type")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .in("integration_type", CHAT_PROVIDERS)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error("Error fetching active provider:", error);
    return null;
  }
  return (
    CHAT_PROVIDERS.find((provider) => provider === data?.integration_type) ??
    null
  );
}
