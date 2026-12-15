import { supabase } from "@/integrations/supabase/client";

/** The sentence a person types to confirm a warming send. */
export const CONFIRM_PHRASE = "אני מאשר שליחת חימום";

/** A warming campaign as `meta-whatsapp-warm` lists it. */
export type Campaign = {
  id: string;
  name: string;
  status: string;
  stats?: Record<string, number>;
  optin_template_name?: string;
  audience_source?: string;
  created_at?: string;
  daily_cap?: number;
};

/** The line the warming calls act on. */
export type WarmLine = { tenantId: string; integrationId: string };

/** The cache key of a line's campaign list. */
export function warmCampaignsKey(integrationId: string) {
  return ["wa-warm-campaigns", integrationId];
}

/** Calls one `meta-whatsapp-warm` action and throws on any error. */
export async function invokeWarm(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke(
    "meta-whatsapp-warm",
    { body },
  );
  if (error) {
    throw error;
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  return data;
}

/** Splits a typed phone list on new lines and commas. */
export function parsePhones(text: string): Array<string> {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** The error text a toast shows, or `fallback`. */
export function errorText(e: unknown, fallback: string): string {
  return e instanceof Error ? e.message : fallback;
}
