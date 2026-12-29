/**
 * Fingerprints for the client-level pulse rules (AIO-226): the dedupe key in
 * pulse_instant_alert_log, as rule:client:bucket. campaign_exception keeps
 * its own campaign/reason/target fingerprint.
 */
import { jerusalemYmd } from "../calendarTimeZone.ts";

/** no_contact: keyed by the last-contact Israel date, so a new contact re-arms it. */
export function noContactFingerprint(
  clientId: string,
  lastContactMs: number,
): string {
  const bucket = Number.isNaN(lastContactMs)
    ? "missing"
    : `last:${jerusalemYmd(new Date(lastContactMs))}`;
  return `no_contact:${clientId}:${bucket}`;
}

/** cpl_spike: one finding per client, whatever the spike size. */
export function cplSpikeFingerprint(clientId: string): string {
  return `cpl_spike:${clientId}:spike`;
}

const OPEN_ISSUES = ":open:";

/**
 * connection_lost: the client's open issues, one key each. A finding repeats
 * inside its window only when it holds an issue that was not sent yet
 * (decideInstantAlertDelivery), so an issue mix that flaps between runs does
 * not resend.
 */
export function connectionLostFingerprint(
  clientId: string,
  issueKeys: Array<string>,
): string {
  const keys = issueKeys.map((key) => key.replaceAll(",", " "));
  return `connection_lost:${clientId}${OPEN_ISSUES}${[...new Set(keys)].sort().join(",")}`;
}

/** The issue keys a client's connection_lost fingerprint holds, or null for any other one. */
export function lostIssueKeys(
  fingerprint: string | null | undefined,
): Array<string> | null {
  const start = fingerprint?.indexOf(OPEN_ISSUES) ?? -1;
  return fingerprint?.startsWith("connection_lost:") && start > 0
    ? fingerprint.slice(start + OPEN_ISSUES.length).split(",")
    : null;
}

/**
 * A lost connection (AIO-342): one finding per disconnect event, so a
 * reconnect followed by a new loss is a new finding.
 */
export function connectionDisconnectFingerprint(
  integrationId: string,
  eventId: string,
): string {
  return `connection_lost:integration:${integrationId}:${eventId}`;
}
