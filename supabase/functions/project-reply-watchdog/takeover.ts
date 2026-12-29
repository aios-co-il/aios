/**
 * Hands one unanswered private WhatsApp request to the route's Grok, and tells the owner why:
 * once per route in ALERT_EVERY_MS while Grok takes the messages, and every time Grok cannot.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { CarmenWaNotify } from "../_shared/carmen-session-identity.ts";
import { engineAck } from "../_shared/project-routes/engine-dispatch.ts";
import {
  PROJECT_ROUTE_COLUMNS,
  type ProjectRoute,
} from "../_shared/project-routes/route.ts";
import { sendWhatsAppAnswer } from "../_shared/project-routes/whatsapp.ts";
import type { UnansweredRequest } from "./claim.ts";

/** One alert per route in this window: an outage of hours is one message, not one per request. */
const ALERT_EVERY_MS = 6 * 60 * 60_000;
/** The part of the message a failure line quotes. */
const EXCERPT_CHARS = 200;

/** What the request row keeps for the watchdog (send.ts). */
export type Watch = { text: string; integration_id: string };

/** The two sends, injectable for tests. */
export type TakeOverSends = {
  /** True when the route's Grok took the message. */
  toGrok: (
    sb: DbClient,
    request: UnansweredRequest,
    route: ProjectRoute,
    target: CarmenWaNotify,
    watch: Watch,
  ) => Promise<boolean>;
  /** Writes a line to the request's chat. */
  tell: (
    sb: DbClient,
    target: CarmenWaNotify,
    text: string,
  ) => Promise<boolean>;
};

/** The real sends: the route's Grok (engine-dispatch.ts) and the chat's Carmen automation. */
export const LIVE_SENDS: TakeOverSends = {
  toGrok: async (sb, request, route, target, watch) =>
    (await engineAck(
      sb,
      {
        tenantId: request.tenant_id,
        integrationId: watch.integration_id,
        connectionUserId: target.connection_user_id,
        senderPhone: target.phone_number ?? "",
        messageText: watch.text,
      },
      { ...route, engine: "grok" },
      watch.text,
    )) !== null,
  tell: sendWhatsAppAnswer,
};

/** How the take-over ended, for the run's log. */
export type TakeOverResult = "grok" | "grok_failed" | "skipped";

/** One run of the watchdog. */
export type WatchdogRun = {
  /** The run's one clock: its claims carry fallback_at = now, which the alert check skips. */
  now: number;
  /** Routes whose owner was already told in this run. */
  alerted: Set<string>;
};

/** Sends the request to Grok and tells the chat when it should hear about it. */
export async function takeOver(
  sb: DbClient,
  request: UnansweredRequest,
  { now, alerted }: WatchdogRun,
  sends: TakeOverSends = LIVE_SENDS,
): Promise<TakeOverResult> {
  const watch = request.watch as Watch | null;
  const target = request.reply_whatsapp as CarmenWaNotify | null;
  const route = await loadRoute(sb, request);
  // A route switched off Claude since the request no longer waits on the project.
  if (!watch?.text || !target?.phone_number || route?.engine !== "claude") {
    return "skipped";
  }
  if (!(await sends.toGrok(sb, request, route, target, watch))) {
    await sends.tell(sb, target, grokFailedLine(route.label, watch.text));
    return "grok_failed";
  }
  if (!alerted.has(route.id) && (await firstInWindow(sb, request, now))) {
    alerted.add(route.id);
    await sends.tell(sb, target, takenOverLine(route.label));
  }
  return "grok";
}

/** The line the owner gets when Grok takes the first unanswered message. */
export function takenOverLine(label: string): string {
  return [
    `אין תשובה מ-${label} כבר 10 דקות (כנראה נגמר הקרדיט השבועי של Claude, או שהסשן תקוע).`,
    `העברתי את ההודעה לגרוק, והתשובה תגיע כאן. כך גם עם הודעות נוספות שלא ייענו בזמן.`,
    `כדי לשלוח ישר לגרוק עד שזה יסתדר: "עבור לגרוק".`,
  ].join("\n");
}

/** The line the owner gets when Grok could not take the message either. */
export function grokFailedLine(label: string, text: string): string {
  return [
    `אין תשובה מ-${label} כבר 10 דקות, וגם גרוק לא קיבל את ההודעה.`,
    `ההודעה: "${excerptOf(text)}"`,
  ].join("\n");
}

/** The start of a message, short enough to quote in a line. */
export function excerptOf(text: string): string {
  const trimmed = text.trim();
  return trimmed.length > EXCERPT_CHARS
    ? `${trimmed.slice(0, EXCERPT_CHARS)}…`
    : trimmed;
}

/** The request's route, read in its org; a switched-off one only when asked, to name it. */
export async function loadRoute(
  sb: DbClient,
  request: Pick<UnansweredRequest, "tenant_id" | "route_id">,
  { evenInactive = false } = {},
): Promise<ProjectRoute | null> {
  const { data, error } = await sb
    .from("carmen_project_routes")
    .select(PROJECT_ROUTE_COLUMNS)
    .eq("tenant_id", request.tenant_id)
    .eq("id", request.route_id)
    .in("active", evenInactive ? [true, false] : [true])
    .maybeSingle();
  if (error) {
    throw new Error(`watchdog route lookup: ${error.message}`);
  }
  return data;
}

/** True when no request of the route was taken over in the alert window before this run. */
async function firstInWindow(
  sb: DbClient,
  request: UnansweredRequest,
  now: number,
): Promise<boolean> {
  const { count, error } = await sb
    .from("carmen_project_requests")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", request.tenant_id)
    .eq("route_id", request.route_id)
    // A meeting summary's fallback_at is another sweep's (meeting-summary-sweep).
    .eq("kind", "chat")
    .gt("fallback_at", new Date(now - ALERT_EVERY_MS).toISOString())
    // This run's claims carry fallback_at = now.
    .lt("fallback_at", new Date(now).toISOString());
  if (error) {
    throw new Error(`watchdog alert lookup: ${error.message}`);
  }
  return (count ?? 0) === 0;
}
