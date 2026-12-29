/** Dedupe of pulse instant alerts against pulse_instant_alert_log (AIO-226). */
import type { Tables } from "../database.types.ts";
import type { PulseInstantAlertCandidate } from "../pulse-instant-alerts.ts";
import type { DbClient } from "../supabase-clients.ts";
import { lostIssueKeys } from "./instant-alert-fingerprint.ts";
import { splitRecipientPhones } from "./instant-alert-send.ts";

export type InstantAlertLogRow = Partial<
  Pick<
    Tables<"pulse_instant_alert_log">,
    "fingerprint" | "severity_score" | "recipient_phone"
  >
>;

/**
 * This org's log rows of the candidate's finding inside the rule's throttle
 * window, newest first, or null when the lookup failed: a failed dedupe
 * lookup must not turn into a resend.
 */
export async function ownRecentDeliveries(
  input: { supabase: Pick<DbClient, "from">; tenantId: string },
  candidate: PulseInstantAlertCandidate,
  throttleHours: number,
  now: Date,
): Promise<Array<InstantAlertLogRow> | null> {
  const { data, error } = await recentAlertDeliveries(
    input.supabase,
    [input.tenantId],
    candidate,
    throttleHours,
    now,
  );
  if (error) {
    console.warn("[pulse-instant-alerts] dedupe lookup failed", error.message);
    return null;
  }
  return data;
}

/**
 * The phones the candidate is still due for (AIO-290): for each phone,
 * decideInstantAlertDelivery runs on the rows that reached it, so a phone
 * whose message failed gets the alert next run while the phones it reached
 * keep their throttle window. A row that lists no phone (older rows may not)
 * counts for every phone. `rows` are newest first.
 */
export function phonesStillDue(
  candidate: Pick<
    PulseInstantAlertCandidate,
    "rule_type" | "fingerprint" | "severity_score"
  >,
  phones: Array<string>,
  rows: Array<InstantAlertLogRow>,
): Array<string> {
  return phones.filter(
    (phone) =>
      decideInstantAlertDelivery(
        candidate,
        rows.filter((row) => rowReachedPhone(row, phone)),
      ).send,
  );
}

/** True when the row lists `phone`, or lists no phone at all. */
function rowReachedPhone(row: InstantAlertLogRow, phone: string): boolean {
  const listed = splitRecipientPhones(row.recipient_phone ?? null);
  return !listed.length || listed.includes(phone);
}

/**
 * Decide against the log rows of this client + rule (+ campaign) inside the
 * rule's throttle window, newest first. Any matching row suppresses a resend,
 * so a finding that flaps A → B → A inside the window is not sent again.
 * campaign_exception resends when it got materially (10%) worse, and a client's
 * connection_lost when it holds an issue that no row in the window named.
 */
export function decideInstantAlertDelivery(
  candidate: Pick<
    PulseInstantAlertCandidate,
    "rule_type" | "fingerprint" | "severity_score"
  >,
  recentRows: Array<InstantAlertLogRow>,
): { send: boolean; reason: "new" | "duplicate" | "materially_worse" } {
  const issues = lostIssueKeys(candidate.fingerprint);
  if (issues) {
    const sent = new Set(
      recentRows.flatMap((row) => lostIssueKeys(row.fingerprint) ?? []),
    );
    // A row that names no issue (no fingerprint, or one from before the issue
    // keys) covers whatever was open then.
    const unnamed = recentRows.some((row) => !lostIssueKeys(row.fingerprint));
    return unnamed || issues.every((issue) => sent.has(issue))
      ? { send: false, reason: "duplicate" }
      : { send: true, reason: "new" };
  }
  const match = recentRows.find((row) =>
    isSameInstantAlertFinding(row.fingerprint, candidate.fingerprint),
  );
  if (!match) {
    return { send: true, reason: "new" };
  }
  if (
    candidate.rule_type === "campaign_exception" &&
    Number(candidate.severity_score || 0) >
      Number(match.severity_score || 0) * 1.1
  ) {
    return { send: true, reason: "materially_worse" };
  }
  return { send: false, reason: "duplicate" };
}

/**
 * pulse_instant_alert_log rows written before AIO-226 have fingerprint NULL
 * (the client-level rules had none). Inside the throttle window such a row is
 * the same finding, so deploying the fingerprints causes no resend wave.
 */
export function isSameInstantAlertFinding(
  loggedFingerprint: string | null | undefined,
  candidateFingerprint: string | null | undefined,
): boolean {
  const logged = loggedFingerprint ?? null;
  if (logged === null) {
    return true;
  }
  return logged === (candidateFingerprint ?? null);
}

/**
 * Up to 50 log rows of this client (none, for a lost connection) + rule
 * (+ campaign) that `tenantIds` sent inside the rule's throttle window,
 * newest first, so a flap back to an earlier finding still matches. The one
 * window query for this org's dedupe and the cross-org one
 * (cross-tenant-recipients.ts).
 */
export async function recentAlertDeliveries(
  supabase: Pick<DbClient, "from">,
  tenantIds: Array<string>,
  candidate: PulseInstantAlertCandidate,
  throttleHours: number,
  now: Date,
) {
  const since = new Date(
    now.getTime() - throttleHours * 60 * 60 * 1000,
  ).toISOString();
  const rows = supabase
    .from("pulse_instant_alert_log")
    .select("recipient_phone, fingerprint, severity_score, sent_at")
    .in("tenant_id", tenantIds);
  // A lost connection is the org's, not a client's (client_id null).
  let query = (
    candidate.client_id === null
      ? rows.is("client_id", null)
      : rows.eq("client_id", candidate.client_id)
  )
    .eq("rule_type", candidate.rule_type)
    .gte("sent_at", since)
    .order("sent_at", { ascending: false })
    .limit(50);
  if (candidate.campaign_key) {
    query = query.eq("campaign_key", candidate.campaign_key);
  }
  const { data, error } = await query;
  return error
    ? { data: null, error }
    : { data: withoutStaleUnnamed(candidate, data, now), error: null };
}

/** How long a row that names no issue holds a client's connection_lost. */
const UNNAMED_ROW_MS = 24 * 3_600_000;

/**
 * Rows from before the issue keys name no issue, so one holds the client's
 * alert for the day it was sent for, and never a new issue all week.
 */
function withoutStaleUnnamed<
  Row extends { fingerprint: string | null; sent_at: string },
>(
  candidate: Pick<PulseInstantAlertCandidate, "fingerprint">,
  rows: Array<Row>,
  now: Date,
): Array<Row> {
  if (!lostIssueKeys(candidate.fingerprint)) {
    return rows;
  }
  return rows.filter(
    (row) =>
      lostIssueKeys(row.fingerprint) ||
      now.getTime() - Date.parse(row.sent_at) < UNNAMED_ROW_MS,
  );
}
