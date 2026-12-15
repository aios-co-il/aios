export const MANYCHAT_BASE_URL = "https://api.manychat.com/fb";

const INVALID_SUBSCRIBER_IDS = [
  "SYNC_CONFLICT",
  "NEEDS_MANUAL_LINK",
  "SYNC_ERROR",
  "EXISTING_WA_SUBSCRIBER",
];

/** False for an empty id or a sync-conflict marker saved in place of one. */
export function isValidSubscriberId(id: string | null | undefined): boolean {
  if (!id) {
    return false;
  }
  return !INVALID_SUBSCRIBER_IDS.includes(id);
}

export async function readManyChatApiKey(
  supabase: any,
  tenantId: string,
): Promise<string> {
  const { data: integration, error: integrationError } = await supabase
    .from("tenant_integrations")
    .select("api_key, settings")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manychat")
    .eq("is_active", true)
    .maybeSingle();

  if (integrationError) {
    console.error("Error fetching ManyChat integration:", integrationError);
    throw new Error("שגיאה בטעינת הגדרות ManyChat");
  }

  if (!integration?.api_key) {
    throw new Error("לא נמצא חיבור ManyChat פעיל לארגון זה");
  }
  return integration.api_key;
}
