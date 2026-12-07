// Which lines a webhook delivery may touch. A Kapso-signed delivery reaches
// only lines listed in kapso_whatsapp_lines (service-role only), found by
// that table's number or WABA; a Meta-signed one only lines not listed there.
// tenant_integrations.settings is user-editable, so it never decides this.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import type { WebhookSource } from "./signature.ts";

type LineRow = Database["public"]["Tables"]["tenant_integrations"]["Row"];

type WabaLine = Pick<LineRow, "id" | "settings">;

/** The active line for the delivery's phone_number_id, or null. */
export async function lineForNumber(
  admin: SupabaseClient,
  source: WebhookSource,
  phoneNumberId: string,
): Promise<LineRow | null> {
  if (source === "kapso") {
    const ids = await kapsoLineIds(admin, "phone_number_id", phoneNumberId);
    return ids.length ? await activeLine(admin, ids[0]) : null;
  }
  const { data: line, error } = await admin
    .from("tenant_integrations")
    .select("*")
    .eq("integration_type", "meta_whatsapp")
    .eq("is_active", true)
    .filter("settings->>phone_number_id", "eq", phoneNumberId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!line || (await isKapsoLine(admin, line.id))) {
    return null;
  }
  return line;
}

/** Every line of the delivery's WABA (active or not), for account updates. */
export async function linesForWaba(
  admin: SupabaseClient,
  source: WebhookSource,
  wabaId: string,
): Promise<Array<WabaLine>> {
  let query = admin
    .from("tenant_integrations")
    .select("id,settings")
    .eq("integration_type", "meta_whatsapp");
  if (source === "kapso") {
    const ids = await kapsoLineIds(admin, "waba_id", wabaId);
    if (!ids.length) {
      return [];
    }
    query = query.in("id", ids);
  } else {
    query = query.filter("settings->>waba_id", "eq", wabaId);
  }
  const { data: lines, error } = await query;
  if (error) {
    throw error;
  }
  if (source === "kapso") {
    return lines ?? [];
  }
  const kapsoIds = await kapsoLineIds(admin, "waba_id", wabaId);
  return (lines ?? []).filter((line) => !kapsoIds.includes(line.id));
}

/** The integration ids kapso_whatsapp_lines lists for a number or WABA. */
async function kapsoLineIds(
  admin: SupabaseClient,
  column: "phone_number_id" | "waba_id",
  value: string,
): Promise<Array<string>> {
  const { data, error } = await admin
    .from("kapso_whatsapp_lines")
    .select("integration_id")
    .eq(column, value);
  if (error) {
    throw error;
  }
  return (data ?? []).map((row) => String(row.integration_id));
}

/** Whether the line was connected through Kapso. */
async function isKapsoLine(
  admin: SupabaseClient,
  integrationId: string,
): Promise<boolean> {
  const { data, error } = await admin
    .from("kapso_whatsapp_lines")
    .select("integration_id")
    .eq("integration_id", integrationId)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return Boolean(data);
}

/** The line by id when it is active. */
async function activeLine(
  admin: SupabaseClient,
  integrationId: string,
): Promise<LineRow | null> {
  const { data, error } = await admin
    .from("tenant_integrations")
    .select("*")
    .eq("id", integrationId)
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}
