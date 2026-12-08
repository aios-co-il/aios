// Answers one wa_media_link link (see index.ts).
import {
  archiveMessageMedia,
  WA_MEDIA_BUCKET,
} from "../_shared/wa-media/archive.ts";
import { onPublicApi } from "../_shared/public-api/url.ts";
import { handleArchiveRequest } from "./archive-request.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** How long the signed storage URL a link redirects to stays valid, in seconds. */
const SIGNED_URL_SECONDS = 300;

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TOKEN = /^[0-9a-f]{64}$/;

/** Answers one link request (GET), or keeps a file as it arrives (POST, service role). */
export async function handleWaMedia(
  req: Request,
  sb: DbClient,
  serviceRoleKeys: Array<string> = [],
): Promise<Response> {
  if (req.method === "POST") {
    return await handleArchiveRequest(req, sb, serviceRoleKeys);
  }
  if (req.method !== "GET") {
    return text("method not allowed", 405);
  }
  const link = parseLink(new URL(req.url));
  if (!link) {
    return notFound();
  }

  try {
    const messageId = await linkedMessage(sb, link.tenantId, link.token);
    if (!messageId) {
      return notFound();
    }
    const archived = await archiveMessageMedia(sb, link.tenantId, messageId);
    if (!archived.ok) {
      console.warn(`[wa-media] file not available: ${archived.refusal}`);
      return text(`media not available: ${archived.refusal}`, 404);
    }

    return redirect(await signedUrl(sb, archived.media.path));
  } catch (cause) {
    console.error(
      `[wa-media] ${cause instanceof Error ? cause.message : cause}`,
    );
    return text("error", 500);
  }
}

/** The tenant and token of a link, or null when either is malformed. */
function parseLink(url: URL): { tenantId: string; token: string } | null {
  const tenantId = url.searchParams.get("tenant") ?? "";
  const token = url.searchParams.get("t") ?? "";

  return UUID.test(tenantId) && TOKEN.test(token) ? { tenantId, token } : null;
}

/** The message an unexpired token of the tenant links to, or null. */
async function linkedMessage(
  sb: DbClient,
  tenantId: string,
  token: string,
): Promise<string | null> {
  const { data, error } = await sb
    .from("wa_media_links")
    .select("message_id")
    .eq("tenant_id", tenantId)
    .eq("token_hash", await sha256Hex(token))
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) {
    throw new Error(`wa_media_links lookup failed: ${error.message}`);
  }

  return data?.message_id ?? null;
}

/** A short signed URL of the kept file, on the public API domain (never supabase.co). */
async function signedUrl(sb: DbClient, path: string): Promise<string> {
  const { data, error } = await sb.storage
    .from(WA_MEDIA_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) {
    throw new Error(`signing failed: ${error?.message ?? "no url"}`);
  }

  return onPublicApi(data.signedUrl);
}

/** The lowercase hex SHA-256 of a token, as wa_media_link stores it. */
async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );

  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** A redirect that no cache keeps: the signed URL it points to expires. */
function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: { Location: location, "Cache-Control": "no-store" },
  });
}

/** The same answer for a malformed, unknown or expired link. */
function notFound(): Response {
  return text("link not found or expired", 404);
}

/** A plain-text answer. */
function text(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
