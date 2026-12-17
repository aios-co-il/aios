/**
 * The Manus line a voice note leaves from: exactly the line that received the
 * message (AIO-654), read with the service role and scoped by tenant.
 */
import { resolveCarmenConnectionRole } from "../_shared/carmen-connection-role.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";
import { asUuidOrNull } from "../_shared/uuid.ts";
import {
  isLineGatewayRefusedError,
  lineGatewayUrl,
} from "../_shared/wa-gateway/line-gateway-url.ts";
import type { VoiceLine } from "./handler.ts";
import { isRecord } from "../_shared/is-record.ts";

/** A tenant_integrations row as far as the voice note needs it. */
type LineRow = {
  id: string;
  tenant_id: string;
  user_id: string | null;
  api_key: string | null;
  settings: unknown;
};

/**
 * The tenant's active Manus line with this id, or null when there is none or
 * it lacks a key or an instance. Never another line. Throws when the read
 * fails.
 */
export async function loadVoiceLine(
  sb: Pick<DbClient, "from">,
  tenantId: string,
  integrationId: string,
): Promise<VoiceLine | null> {
  if (!asUuidOrNull(tenantId) || !asUuidOrNull(integrationId)) {
    return null;
  }
  const { data, error } = await sb
    .from("tenant_integrations")
    .select("id, tenant_id, user_id, api_key, settings")
    .eq("id", integrationId)
    .eq("tenant_id", tenantId)
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .maybeSingle();
  if (error) {
    throw new Error(`tenant_integrations read failed: ${error.message}`);
  }

  return gatewayLine(data);
}

/** Own gateway URL when settings name one; null when unset or refused. */
function resolveVoiceGatewayUrl(
  settings: Record<string, unknown>,
  integrationId: string,
): string | null {
  if (typeof settings.gateway_url !== "string") {
    return null;
  }
  try {
    return lineGatewayUrl(settings, undefined, { integrationId });
  } catch (error) {
    if (isLineGatewayRefusedError(error)) {
      console.error("[send-manus-wa-voice] line gateway_url refused:", {
        integrationId: error.detail.integrationId,
        host: error.detail.host,
        reason: error.detail.reason,
      });
      return null;
    }
    throw error;
  }
}

/** The line's gateway fields, or null when its key or instance is missing. */
function gatewayLine(row: LineRow | null): VoiceLine | null {
  const settings = isRecord(row?.settings) ? row.settings : {};
  const instanceId = settings.instance_id;
  if (!row?.api_key || typeof instanceId !== "string" || !instanceId) {
    return null;
  }

  return {
    id: row.id,
    tenantId: row.tenant_id,
    ownerUserId: row.user_id,
    // The rule the webhook applies to this Manus line (manus-wa-webhook).
    role: resolveCarmenConnectionRole(
      { integration_type: "manus_wa", settings },
      { tenantHasActiveManus: true },
    ),
    apiKey: row.api_key,
    instanceId,
    gatewayUrl: resolveVoiceGatewayUrl(settings, row.id),
  };
}
