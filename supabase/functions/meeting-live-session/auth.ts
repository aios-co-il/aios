// The live page proves itself with the secret in its URL: only the session it was made for,
// while that session is live, and never past the session's lifetime.
import type { serviceClient } from "../_shared/supabase-clients.ts";

type Db = Pick<ReturnType<typeof serviceClient>, "from">;

export type LiveSession = {
  id: string;
  tenant_id: string;
  voice_muted: boolean;
  voice_reply_count: number;
};

const MAX_SESSION_AGE_MS = 8 * 60 * 60 * 1000;
const ENDED = new Set(["processing", "done", "failed", "cancelled"]);

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** The session the secret belongs to, or null (wrong id, wrong secret, not live, too old). */
export async function authorizeLive(
  db: Db,
  sessionId: unknown,
  token: unknown,
  now = Date.now(),
): Promise<LiveSession | null> {
  if (typeof sessionId !== "string" || typeof token !== "string") {
    return null;
  }
  if (token.length < 32 || token.length > 200) {
    return null;
  }
  const { data } = await db
    .from("meeting_bot_sessions")
    .select(
      "id, tenant_id, status, created_at, voice_mode, voice_muted, voice_reply_count, voice_live_token_hash",
    )
    .eq("id", sessionId)
    .maybeSingle();
  if (!data || data.voice_mode !== "live" || !data.voice_live_token_hash) {
    return null;
  }
  if ((await sha256Hex(token)) !== data.voice_live_token_hash) {
    return null;
  }
  const age = now - Date.parse(data.created_at);
  if (ENDED.has(data.status) || !(age < MAX_SESSION_AGE_MS)) {
    return null;
  }
  return data;
}
