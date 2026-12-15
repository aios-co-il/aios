// Where a WhatsApp Cloud API line sends its Graph calls. A line connected
// directly to Meta calls graph.facebook.com with its own business token; a
// line connected through Kapso (an official WhatsApp BSP) calls Kapso's
// Graph-compatible proxy with the project's API key, so the request bodies
// and paths stay the same for both.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { DEFAULT_META_GRAPH_VERSION } from "../meta-whatsapp.ts";

/** The Graph version Kapso's proxy serves (docs.kapso.ai, Meta proxy). */
export const KAPSO_GRAPH_VERSION = "v24.0";

const DEFAULT_KAPSO_META_BASE_URL = "https://api.kapso.ai/meta/whatsapp";

export type CloudApiTransport = {
  provider: "meta" | "kapso";
  /** Base URL including the Graph version, without a trailing slash. */
  baseUrl: string;
  headers: Record<string, string>;
};

export type CloudApiTransportResult =
  | { ok: true; transport: CloudApiTransport }
  | {
      ok: false;
      error:
        | "meta_whatsapp_token_missing"
        | "kapso_not_configured"
        | "kapso_line_mismatch";
    };

/** The `settings.provider` a Kapso line shows; display only, since users can edit settings. */
export const KAPSO_PROVIDER = "kapso";

/**
 * The base URL and auth headers for one `meta_whatsapp` line: Kapso's proxy
 * with `KAPSO_API_KEY` for a line listed in `kapso_whatsapp_lines`, or Graph
 * with the line's token from `meta_whatsapp_tokens`.
 */
export async function cloudApiTransport(
  admin: SupabaseClient,
  line: { id: string; tenant_id: string },
  settings: Record<string, unknown> | null,
): Promise<CloudApiTransportResult> {
  const { data: kapsoLine, error: kapsoError } = await admin
    .from("kapso_whatsapp_lines")
    .select("phone_number_id,waba_id")
    .eq("integration_id", line.id)
    .eq("tenant_id", line.tenant_id)
    .maybeSingle();
  if (kapsoError) {
    throw kapsoError;
  }
  if (kapsoLine) {
    // The project key reaches every Kapso number, so the number and WABA the
    // caller names (from user-editable settings) must be this line's own.
    const matches =
      settings?.phone_number_id === kapsoLine.phone_number_id &&
      (settings?.waba_id ?? null) === kapsoLine.waba_id;
    if (!matches) {
      console.error("[kapso] line settings differ from kapso_whatsapp_lines", {
        integrationId: line.id,
      });
      return { ok: false, error: "kapso_line_mismatch" };
    }
    return kapsoTransport();
  }
  // meta_whatsapp_tokens has no tenant_id; the caller resolved the
  // integration inside its tenant.
  const { data: tokenRow, error } = await admin
    .from("meta_whatsapp_tokens")
    .select("access_token")
    .eq("integration_id", line.id)
    .maybeSingle();
  if (error) {
    throw error;
  }
  if (!tokenRow?.access_token) {
    return { ok: false, error: "meta_whatsapp_token_missing" };
  }
  const graphVersion = String(
    settings?.graph_version ??
      Deno.env.get("META_GRAPH_API_VERSION") ??
      DEFAULT_META_GRAPH_VERSION,
  );
  return {
    ok: true,
    transport: {
      provider: "meta",
      baseUrl: `https://graph.facebook.com/${graphVersion}`,
      headers: { Authorization: `Bearer ${tokenRow.access_token}` },
    },
  };
}

/** Kapso's Graph proxy, authorised by the project API key. */
function kapsoTransport(): CloudApiTransportResult {
  const apiKey = Deno.env.get("KAPSO_API_KEY") ?? "";
  if (!apiKey) {
    console.error("[kapso] KAPSO_API_KEY is not set");
    return { ok: false, error: "kapso_not_configured" };
  }
  const base = (
    Deno.env.get("KAPSO_META_BASE_URL") ?? DEFAULT_KAPSO_META_BASE_URL
  ).replace(/\/+$/, "");
  return {
    ok: true,
    transport: {
      provider: "kapso",
      baseUrl: `${base}/${KAPSO_GRAPH_VERSION}`,
      headers: { "X-API-Key": apiKey },
    },
  };
}
