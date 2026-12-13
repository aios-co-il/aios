import {
  cplSpikeFingerprint,
  noContactFingerprint,
} from "./instant-alert-fingerprint.ts";
import type {
  PulseInstantAlertCandidate,
  PulseSnapshotAlertInput,
} from "./instant-alert-types.ts";

/** An alert when the client's last call is missing or older than `days`. */
export function noContactCandidate(
  snapshot: PulseSnapshotAlertInput,
  clientName: string,
  days: number,
  nowMs: number,
): PulseInstantAlertCandidate | null {
  const staleMs = days * 24 * 60 * 60 * 1000;
  const lastContact = snapshot.last_client_call_at
    ? new Date(snapshot.last_client_call_at).getTime()
    : Number.NaN;
  const missing = Number.isNaN(lastContact);
  const stale = !missing && nowMs - lastContact > staleMs;
  if (!missing && !stale) {
    return null;
  }
  return {
    client_id: snapshot.client_id,
    client_name: clientName,
    rule_type: "no_contact",
    fingerprint: noContactFingerprint(snapshot.client_id, lastContact),
    line: `${clientName} — ${
      missing
        ? "לא תועד"
        : `קשר אחרון: ${new Date(lastContact).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" })}`
    }`,
  };
}

/** An alert when the week's CPL rose by at least `threshold` percent. */
export function cplSpikeCandidate(
  snapshot: PulseSnapshotAlertInput,
  clientName: string,
  threshold: number,
): PulseInstantAlertCandidate | null {
  const change = snapshot.cpl_change_pct;
  // Negated as a whole so a non-numeric change (NaN) sends nothing.
  if (
    change === null ||
    change === undefined ||
    !(Number(change) >= threshold)
  ) {
    return null;
  }
  return {
    client_id: snapshot.client_id,
    client_name: clientName,
    rule_type: "cpl_spike",
    fingerprint: cplSpikeFingerprint(snapshot.client_id),
    line: `${clientName} — CPL עלה ב-${Math.round(Number(change) * 10) / 10}% לעומת השבוע הקודם`,
  };
}
