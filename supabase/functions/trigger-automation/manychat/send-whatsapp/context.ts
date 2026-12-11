import { manyChatPhoneLast9 } from "../subscriber-lookup.ts";

export const MANYCHAT_BASE_URL = "https://api.manychat.com/fb";

export type CrmContactType = "lead" | "client";

/** State of one ManyChat WhatsApp send; the steps fill it in as they go. */
export interface ManyChatSendContext {
  supabase: any;
  apiKey: string;
  tenantId: string;
  /** The explicit `phone_field` from the step config, trimmed ("" when unset). */
  phoneField: string;
  contactPhone: string | null;
  contactRecord: any;
  contactType: CrmContactType | null;
}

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

/**
 * When phone_field sends to a different destination (e.g. a campaigner testing
 * on their own number), ManyChat is resolved by that phone only and the CRM
 * record is not linked. Reads the context as it is now: the phone can change.
 */
export function shouldLinkSubscriberToCrm(ctx: ManyChatSendContext): boolean {
  if (!ctx.phoneField) {
    return true;
  }
  if (!ctx.contactRecord?.phone || !ctx.contactPhone) {
    return true;
  }
  return (
    manyChatPhoneLast9(ctx.contactPhone) ===
    manyChatPhoneLast9(ctx.contactRecord.phone)
  );
}

export async function persistManychatSubscriberId(
  ctx: ManyChatSendContext,
  subId: string,
): Promise<void> {
  if (!shouldLinkSubscriberToCrm(ctx) || !ctx.contactRecord?.id) {
    return;
  }
  if (!ctx.contactType) {
    return;
  }
  const table = ctx.contactType === "lead" ? "leads" : "clients";
  await ctx.supabase
    .from(table)
    .update({ manychat_subscriber_id: subId })
    .eq("id", ctx.contactRecord.id);
}
