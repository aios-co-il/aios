import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import {
  isLineGatewayRefusedError,
  lineGatewayUrl,
} from "../../_shared/wa-gateway/line-gateway-url.ts";
import type { CheckRow } from "../check-row.ts";
import { timedFetch } from "../timed-fetch.ts";
import { alertOnLineChange, loggedOutDetail } from "./whatsapp-line-alert.ts";

/** A gateway WhatsApp line, as tenant_integrations stores it. */
export type WhatsAppLine = {
  id: string;
  tenant_id: string;
  api_key: string | null;
  settings: Record<string, unknown> | null;
  display_name?: string | null;
  shared_from_integration_id?: string | null;
};

type LineState = Pick<CheckRow, "status" | "detail">;

/** Statuses of a line that is on its way back by itself. */
const RECOVERING = ["INITIALIZING", "RECONNECTING"];

/**
 * WhatsApp gateway: one row per active line with the line's own login state,
 * and an alert when a line stays logged out or comes back.
 */
export async function probeWhatsAppLines(
  supabase: SupabaseClient,
  rows: Array<CheckRow>,
  now: Date = new Date(),
): Promise<void> {
  const { data: waIntegrations, error } = await supabase
    .from("tenant_integrations")
    .select(
      "id, tenant_id, api_key, settings, display_name, shared_from_integration_id",
    )
    .eq("integration_type", "manus_wa")
    .eq("is_active", true)
    .order("id");
  if (error) {
    console.error("[probe] whatsapp lines read failed", error.message);
  }
  for (const line of (waIntegrations ?? []) as Array<WhatsAppLine>) {
    const row = await checkLine(line);
    if (!row) {
      continue;
    }
    rows.push(row);
    // A line shared with another org is the same phone: its own org alerts.
    if (!line.shared_from_integration_id) {
      await alertOnLineChange(supabase, line, row, now);
    }
  }
}

/** The line's health row, or null for a line that has nothing to check. */
async function checkLine(line: WhatsAppLine): Promise<CheckRow | null> {
  const instanceId = line.settings?.instance_id;
  if (!instanceId || !line.api_key) {
    return null;
  }
  const base = { tenant_id: line.tenant_id, service: "whatsapp" };
  let gatewayBase: string;
  try {
    gatewayBase = lineGatewayUrl(line.settings, undefined, {
      integrationId: line.id,
    });
  } catch (error) {
    if (isLineGatewayRefusedError(error)) {
      return {
        ...base,
        status: "warn",
        latency_ms: null,
        detail: `gateway_url refused: ${error.detail.reason}`,
      };
    }
    throw error;
  }
  const res = await timedFetch(
    `${gatewayBase}/api/v1/instances/${instanceId}/status`,
    { headers: { "X-Api-Key": line.api_key } },
  );
  const row = { ...base, latency_ms: res.latency };
  if (res.status === null) {
    return { ...row, status: "down", detail: res.error ?? "no response" };
  }
  if (res.status !== 200) {
    return { ...row, status: "warn", detail: `HTTP ${res.status}` };
  }
  const state = lineState(line.id, res.body);
  return state && { ...row, ...state };
}

/**
 * What the gateway's answer says about the line. The gateway answers 200 for a
 * logged-out line too, so only the body tells. Null for a line that never
 * connected: it waits for its first QR scan and is not a fault.
 */
export function lineState(lineId: string, body: string): LineState | null {
  const { status, phoneNumber } = parseStatus(body);
  if (status === "CONNECTED") {
    return { status: "ok", detail: `line ${lineId} connected` };
  }
  if (typeof status !== "string") {
    return { status: "warn", detail: `line ${lineId}: no status in the reply` };
  }
  if (!phoneNumber) {
    return null;
  }
  return RECOVERING.includes(status)
    ? { status: "warn", detail: `line ${lineId} ${status.toLowerCase()}` }
    : { status: "down", detail: loggedOutDetail(lineId) };
}

/** The gateway's status body, or an empty one when it is not a JSON object. */
function parseStatus(body: string): {
  status?: unknown;
  phoneNumber?: unknown;
} {
  try {
    const parsed: unknown = JSON.parse(body);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
