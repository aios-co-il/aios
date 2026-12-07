/**
 * Short-lived links that show a site's drafts (docs/site-cms-plan.md §3.4). site-editor creates
 * one; site-feed accepts it. Only the token's SHA-256 is stored.
 */
import type { DbClient } from "../supabase-clients.ts";
import type { Editor } from "./editor.ts";

/** How long a preview link works. */
export const PREVIEW_TTL_MS = 2 * 60 * 60 * 1000;

/** Creates a preview token for the site, returning the token and when it stops working. */
export async function createPreviewToken(
  db: DbClient,
  editor: Editor,
  siteId: string,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: string }> {
  const token = randomToken();
  const expiresAt = new Date(now.getTime() + PREVIEW_TTL_MS).toISOString();

  const { error } = await db.from("site_preview_tokens").insert({
    tenant_id: editor.tenantId,
    site_id: siteId,
    token_hash: await hashToken(token),
    created_by: editor.userId,
    expires_at: expiresAt,
  });
  if (error) {
    throw new Error(`preview token insert failed: ${error.message}`);
  }
  return { token, expiresAt };
}

/** Whether `token` is an unexpired preview token for this site of this tenant. */
export async function isValidPreviewToken(
  db: DbClient,
  site: { id: string; tenant_id: string },
  token: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return false;
  }

  const { data, error } = await db
    .from("site_preview_tokens")
    .select("id")
    .eq("tenant_id", site.tenant_id)
    .eq("site_id", site.id)
    .eq("token_hash", await hashToken(token))
    .gt("expires_at", now.toISOString())
    .maybeSingle();
  if (error) {
    throw new Error(`preview token lookup failed: ${error.message}`);
  }
  return data !== null;
}

/** The hex SHA-256 of a token. */
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** 32 random bytes as unpadded base64url: 43 characters. */
function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
