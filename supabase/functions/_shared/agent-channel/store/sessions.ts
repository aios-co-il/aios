import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import type { ChannelProvider, ChannelSessionRow } from "../types.ts";

export async function getRunningSession(
  sb: SupabaseClient,
  conversationId: string,
  provider: ChannelProvider,
): Promise<ChannelSessionRow | null> {
  const { data } = await sb
    .from("agent_channel_sessions")
    .select("*")
    .eq("conversation_id", conversationId)
    .eq("provider", provider)
    .in("status", ["running", "waiting"])
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as ChannelSessionRow) || null;
}

export async function getLatestSession(
  sb: SupabaseClient,
  conversationId: string,
  provider: ChannelProvider,
): Promise<ChannelSessionRow | null> {
  const { data } = await sb
    .from("agent_channel_sessions")
    .select("*")
    .eq("conversation_id", conversationId)
    .eq("provider", provider)
    .order("last_activity_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as ChannelSessionRow) || null;
}

export async function upsertRunningSession(
  sb: SupabaseClient,
  row: {
    tenant_id: string;
    conversation_id: string;
    brain_route_id: string | null;
    provider: ChannelProvider;
    external_session_id?: string | null;
    external_run_id?: string | null;
    external_url?: string | null;
    conversation_key?: string | null;
    status?: string;
    parliament_run_id?: string | null;
    parliament_round?: number | null;
    metadata?: Record<string, unknown>;
  },
): Promise<ChannelSessionRow> {
  const existing =
    (await getRunningSession(sb, row.conversation_id, row.provider)) ||
    (await getLatestSession(sb, row.conversation_id, row.provider));
  if (existing) {
    const { data, error } = await sb
      .from("agent_channel_sessions")
      .update({
        brain_route_id: row.brain_route_id,
        external_session_id:
          row.external_session_id ?? existing.external_session_id,
        external_run_id: row.external_run_id ?? existing.external_run_id,
        external_url: row.external_url ?? existing.external_url,
        conversation_key: row.conversation_key ?? existing.conversation_key,
        status: row.status ?? existing.status,
        parliament_run_id: row.parliament_run_id ?? existing.parliament_run_id,
        parliament_round: row.parliament_round ?? existing.parliament_round,
        metadata: { ...(existing.metadata || {}), ...(row.metadata || {}) },
        last_activity_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error || !data) {
      throw new Error(`update session failed: ${error?.message}`);
    }
    return data as ChannelSessionRow;
  }
  const { data, error } = await sb
    .from("agent_channel_sessions")
    .insert({
      tenant_id: row.tenant_id,
      conversation_id: row.conversation_id,
      brain_route_id: row.brain_route_id,
      provider: row.provider,
      external_session_id: row.external_session_id ?? null,
      external_run_id: row.external_run_id ?? null,
      external_url: row.external_url ?? null,
      conversation_key: row.conversation_key ?? null,
      status: row.status ?? "running",
      parliament_run_id: row.parliament_run_id ?? null,
      parliament_round: row.parliament_round ?? null,
      metadata: row.metadata ?? {},
      last_activity_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`insert session failed: ${error?.message}`);
  }
  return data as ChannelSessionRow;
}
