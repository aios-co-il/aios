// Which lines a webhook delivery may touch. A Kapso-signed delivery reaches
// only lines listed in kapso_whatsapp_lines (service-role only), found by
// that table's number or WABA; a Meta-signed one only lines not listed there.
// tenant_integrations.settings is user-editable, so it never decides this.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { Database } from "../_shared/database.types.ts";
import type { WebhookSource } from "./signature.ts";

type LineRow = Database["public"]["Tables"]["tenant_integrations"]["Row"];

type WabaLine = Pick<LineRow, "id" | "settings" | "tenant_id">;

/** A kapso_whatsapp_lines row: the line and the tenant it was connected for. */
type KapsoLine = { integrationId: string; tenantId: string };

/** The active line for the delivery's phone_number_id, or null. */
export async function lineForNumber(
  admin: SupabaseClient,
  source: WebhookSource,
  phoneNumberId: string,
): Promise<LineRow | null> {
  if (source === "kapso") {
    const [mapped] = await kapsoLines(admin, "phone_number_id", phoneNumberId);
    return mapped ? await activeLine(admin, mapped) : null;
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
  if (!line || (await kapsoIdsAmong(admin, [line.id])).length) {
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
    .select("id,settings,tenant_id")
    .eq("integration_type", "meta_whatsapp");
  const mapped =
    source === "kapso" ? await kapsoLines(admin, "waba_id", wabaId) : [];
  if (source === "kapso") {
    if (!mapped.length) {
      return [];
    }
    query = query.in(
      "id",
      mapped.map((line) => line.integrationId),
    );
  } else {
    query = query.filter("settings->>waba_id", "eq", wabaId);
  }
  const { data: lines, error } = await query;
  if (error) {
    throw error;
  }
  if (source === "kapso") {
    // A line moved to another tenant after connecting is not reached.
    return (lines ?? []).filter((line) =>
      mapped.some(
        (kapso) =>
          kapso.integrationId === line.id && kapso.tenantId === line.tenant_id,
      ),
    );
  }
  // Kapso lines are left out by id, whatever WABA their settings now name.
  const kapsoIds = await kapsoIdsAmong(
    admin,
    (lines ?? []).map((line) => line.id),
  );
  return (lines ?? []).filter((line) => !kapsoIds.includes(line.id));
}

/** The kapso_whatsapp_lines rows for a number or WABA. */
async function kapsoLines(
  admin: SupabaseClient,
  column: "phone_number_id" | "waba_id",
  value: string,
): Promise<Array<KapsoLine>> {
  const { data, error } = await admin
    .from("kapso_whatsapp_lines")
    .select("integration_id,tenant_id")
    .eq(column, value);
  if (error) {
    throw error;
  }
  return (data ?? []).map((row) => ({
    integrationId: row.integration_id,
    tenantId: row.tenant_id,
  }));
}

/** Which of these line ids kapso_whatsapp_lines lists. */
async function kapsoIdsAmong(
  admin: SupabaseClient,
  integrationIds: Array<string>,
): Promise<Array<string>> {
  if (!integrationIds.length) {
    return [];
  }
  const { data, error } = await admin
    .from("kapso_whatsapp_lines")
    .select("integration_id")
    .in("integration_id", integrationIds);
  if (error) {
    throw error;
  }
  return (data ?? []).map((row) => row.integration_id);
}

/** The mapped line when it is active and still in the tenant it was connected for. */
async function activeLine(
  admin: SupabaseClient,
  mapped: KapsoLine,
): Promise<LineRow | null> {
  const { data, error } = await admin
    .from("tenant_integrations")
    .select("*")
    .eq("id", mapped.integrationId)
    .eq("tenant_id", mapped.tenantId)
    .eq("integration_type", "meta_whatsapp")
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw error;
  }
  return data;
}
