// One bot per meeting: several senders (the assistant's calendar round, a link pasted in
// WhatsApp, the web app) can ask for the same meeting, and only the first gets a bot.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type MeetingPlatform, platformLabel } from "../_shared/meeting-url.ts";
import { json } from "./http.ts";
import { meetingKey } from "./meeting-key.ts";
import { insertSession, type SessionInsert } from "./session.ts";

const MINUTE_MS = 60_000;
/** An older session whose end was never recorded must not hold a recurring link. */
const LONGEST_MEETING_MS = 240 * MINUTE_MS;
/** A bot due later than this is for the link's next meeting, not this one. */
const JOINING_SOON_MS = 15 * MINUTE_MS;

const ACTIVE_STATUSES = ["scheduled", "joining", "waiting_room", "in_meeting"];

/** What the meeting's summary attaches to, as the session stores it. */
interface SessionTarget {
  client_id: string | null;
  lead_id: string | null;
  agency_id: string | null;
  campaigner_ids: Array<string>;
  summary_scope: string;
}

/** A session as this request inserts it. */
export type ClaimedSession = SessionInsert &
  SessionTarget & {
    meeting_url: string;
    platform: MeetingPlatform;
    scheduled_start: string;
    voice_mode?: "turn" | "live";
  };

interface ActiveSession extends SessionTarget {
  id: string;
  meeting_url: string;
  scheduled_start: string;
  external_bot_id: string | null;
  voice_mode: string | null;
}

/**
 * The new session's id, or the answer that ends the request: the insert failed, or a bot
 * is already in this meeting. The row goes in before the check, so of two requests that
 * arrive together the later one sees the earlier one and gives way.
 */
export async function claimSession(
  admin: SupabaseClient,
  row: ClaimedSession,
): Promise<string | Response> {
  const sessionId = await insertSession(admin, row);
  if (sessionId instanceof Response) {
    return sessionId;
  }
  const first = await firstSessionInMeeting(admin, row);
  if (!first || first.id === sessionId) {
    return sessionId;
  }
  await removeSession(admin, row.tenant_id, sessionId);
  await adoptTarget(admin, first, row);
  return json({
    success: true,
    already_joined: true,
    session_id: first.id,
    bot_id: first.external_bot_id,
    platform: row.platform,
    platform_label: platformLabel(row.platform),
    message: "הבוט כבר נמצא בפגישה הזאת, ולכן לא נשלח בוט נוסף.",
  });
}

/** The org's earliest active session for this meeting; null when the lookup failed, so the bot still joins. */
async function firstSessionInMeeting(
  admin: SupabaseClient,
  row: ClaimedSession,
): Promise<ActiveSession | null> {
  const { data, error } = await admin
    .from("meeting_bot_sessions")
    .select(
      "id, meeting_url, scheduled_start, external_bot_id, voice_mode, client_id, lead_id, agency_id, campaigner_ids, summary_scope",
    )
    .eq("tenant_id", row.tenant_id)
    .in("status", ACTIVE_STATUSES)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) {
    console.error("[dispatch-meeting-bot] active bot lookup failed", error);
    return null;
  }
  const sessions: Array<ActiveSession> = data ?? [];
  return sessions.find((session) => coversMeeting(session, row)) ?? null;
}

/** Whether the session's bot serves this request: same meeting, same time, and able to speak if asked to. */
function coversMeeting(session: ActiveSession, row: ClaimedSession): boolean {
  const startsAfterMs =
    Date.parse(session.scheduled_start) - Date.parse(row.scheduled_start);
  const speaks = session.voice_mode === "turn" || session.voice_mode === "live";
  return (
    meetingKey(session.meeting_url) === meetingKey(row.meeting_url) &&
    startsAfterMs >= -LONGEST_MEETING_MS &&
    startsAfterMs <= JOINING_SOON_MS &&
    (speaks || !row.voice_mode)
  );
}

/** Removes the row of a request that gave way; it never had a bot. */
async function removeSession(
  admin: SupabaseClient,
  tenantId: string,
  sessionId: string,
): Promise<void> {
  const { error } = await admin
    .from("meeting_bot_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("tenant_id", tenantId);
  if (error) {
    console.error("[dispatch-meeting-bot] duplicate row not removed", error);
  }
}

/** Gives the first session this request's client, lead or team when it was sent without any. */
async function adoptTarget(
  admin: SupabaseClient,
  first: ActiveSession,
  row: ClaimedSession,
): Promise<void> {
  if (hasTarget(first) || !hasTarget(row)) {
    return;
  }
  const { client_id, lead_id, agency_id, campaigner_ids, summary_scope } = row;
  const { error } = await admin
    .from("meeting_bot_sessions")
    .update({ client_id, lead_id, agency_id, campaigner_ids, summary_scope })
    .eq("id", first.id)
    .eq("tenant_id", row.tenant_id);
  if (error) {
    console.error("[dispatch-meeting-bot] summary target not saved", error);
  }
}

/** Whether someone chose what the summary attaches to. */
function hasTarget(target: SessionTarget): boolean {
  return (
    target.summary_scope !== "auto" || !!target.client_id || !!target.lead_id
  );
}
