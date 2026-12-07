// Writes a Kapso number's `meta_whatsapp` line row (save-line.ts): a new
// line gets AIOS defaults, a reconnect updates only the Kapso-owned fields.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import {
  KAPSO_GRAPH_VERSION,
  KAPSO_PROVIDER,
} from "../_shared/kapso/cloud-api.ts";
import type { Caller } from "./contract.ts";
import type { KapsoPhoneNumber } from "./platform.ts";

/** Inserts or updates the line row; returns its id. */
export async function writeLine(
  admin: SupabaseClient,
  number: KapsoPhoneNumber,
  caller: Caller,
  existingId: string | null,
): Promise<string> {
  const kapsoFields = {
    instance_id: number.phone_number_id,
    display_name:
      number.verified_name || number.display_phone_number || "WhatsApp Kapso",
    is_active: true,
  };
  const kapsoSettings = {
    provider: KAPSO_PROVIDER,
    waba_id: number.business_account_id,
    phone_number_id: number.phone_number_id,
    display_phone_number: number.display_phone_number,
    verified_name: number.verified_name,
    quality_rating: number.quality_rating,
    platform_type: "CLOUD_API",
    coexistence_enabled: number.is_coexistence === true,
    onboarding_method: "kapso_setup_link",
    graph_version: KAPSO_GRAPH_VERSION,
  };
  // A reconnect keeps the line's owner, visibility and other settings (for
  // example carmen_role); only a new line gets the defaults. Select-then-write:
  // a concurrent settings edit between the read and the update can be lost.
  const keptSettings = existingId
    ? await lineSettings(admin, existingId, caller.tenantId)
    : {};
  const write = existingId
    ? admin
        .from("tenant_integrations")
        .update({
          ...kapsoFields,
          settings: { ...keptSettings, ...kapsoSettings },
        })
        .eq("id", existingId)
        .eq("tenant_id", caller.tenantId)
    : admin.from("tenant_integrations").insert({
        ...kapsoFields,
        tenant_id: caller.tenantId,
        user_id: caller.userId,
        integration_type: "meta_whatsapp",
        connection_visibility: "org",
        settings: kapsoSettings,
      });
  const { data: line, error } = await write.select("id").single();
  if (error) {
    throw error;
  }
  return line.id;
}

/** The line's current settings object. */
async function lineSettings(
  admin: SupabaseClient,
  lineId: string,
  tenantId: string,
): Promise<Record<string, unknown>> {
  const { data, error } = await admin
    .from("tenant_integrations")
    .select("settings")
    .eq("id", lineId)
    .eq("tenant_id", tenantId)
    .single();
  if (error) {
    throw error;
  }
  const settings: unknown = data.settings;
  return settings && typeof settings === "object" && !Array.isArray(settings)
    ? (settings as Record<string, unknown>)
    : {};
}
