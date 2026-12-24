import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { ChannelProvider, ChannelSessionRow } from "../types.ts";
import { getLatestSession, getRunningSession } from "./sessions.ts";

export async function completeSession(
  sb: SupabaseClient,
  sessionId: string,
  status: "completed" | "failed" | "cancelled" = "completed",
): Promise<void> {
  await sb
    .from("agent_channel_sessions")
    .update({ status, last_activity_at: new Date().toISOString() })
    .eq("id", sessionId);
}

export async function loadSession(
  sb: SupabaseClient,
  sessionId: string,
): Promise<ChannelSessionRow | null> {
  const { data, error } = await sb
    .from("agent_channel_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (error) {
    console.error("[agent-channel] session lookup failed", error);
    throw new SessionLookupError();
  }

  return (data as ChannelSessionRow) || null;
}

/** A retryable session failure whose message is safe at caller boundaries. */
export class SessionLookupError extends Error {
  /** Retain database details in server logs. */
  constructor() {
    super("Unable to load channel session");
    this.name = "SessionLookupError";
  }
}

/** Resolve the Command Center session to deliver async replies back into AIOS. */
export async function resolveCallbackSessionForTenant(
  sb: SupabaseClient,
  tenantId: string,
  conversationIdHint?: string | null,
): Promise<ChannelSessionRow | null> {
  const hint = String(conversationIdHint || "").trim();
  if (hint) {
    for (const provider of [
      "cursor",
      "grok",
      "codex",
    ] as Array<ChannelProvider>) {
      const running = await getRunningSession(sb, hint, provider);
      if (running) {
        return running;
      }
      const latest = await getLatestSession(sb, hint, provider);
      if (latest) {
        return latest;
      }
    }
  }
  const { data } = await sb
    .from("agent_channel_sessions")
    .select("*")
    .eq("tenant_id", tenantId)
    .in("provider", ["cursor", "grok", "codex"])
    .in("status", ["running", "waiting"])
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (data) {
    return data as ChannelSessionRow;
  }
  const { data: recent } = await sb
    .from("agent_channel_sessions")
    .select("*")
    .eq("tenant_id", tenantId)
    .in("provider", ["cursor", "grok", "codex"])
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (recent as ChannelSessionRow) || null;
}
