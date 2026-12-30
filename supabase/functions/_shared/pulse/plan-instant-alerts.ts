/** Which pulse instant alerts a run sends, decided before any is queued. */
import type {
  InstantPulseAlertsInput,
  PulseAlertRuleType,
  PulseInstantAlertCandidate,
} from "../pulse-instant-alerts.ts";
import { isInAudience } from "./account-watch-overlap.ts";
import { withoutPhonesAlertedElsewhere } from "./cross-tenant-recipients.ts";
import {
  type InstantAlertLogRow,
  ownRecentDeliveries,
  phonesStillDue,
} from "./instant-alert-dedupe.ts";
import { joinRecipientPhones } from "./instant-alert-send.ts";
import type { PlannedInstantAlert } from "./planned-alert.ts";

const RULE_THROTTLE_HOURS: Record<PulseAlertRuleType, number> = {
  no_contact: 7 * 24,
  cpl_spike: 7 * 24,
  // An issue that stays open is named again weekly; a new one goes out at once.
  connection_lost: 7 * 24,
  campaign_exception: 7 * 24,
  // A table that keeps spending while switched off is named again weekly.
  report_off_spending: 7 * 24,
};

/**
 * Code decides what goes out, before any message is queued: the org's
 * recipients from `recipientsFor` in the alert's audience, minus each phone this org already sent
 * the finding to inside the rule's throttle window (dedupe is per phone),
 * minus the phones an org sharing the client's agency already alerted.
 * Alerts accepted earlier in this run count like log rows, since they are
 * logged only after the sends. Two overlapping runs of one org can both plan
 * an alert: there is no per-org run lease yet (AIO-158).
 */
export async function planInstantAlerts(
  input: Pick<InstantPulseAlertsInput, "supabase" | "tenantId" | "snapshots">,
  candidates: Array<PulseInstantAlertCandidate>,
  now: Date,
  recipientsFor: (
    candidate: PulseInstantAlertCandidate,
    agencyId: string | null | undefined,
  ) => Promise<Array<{ phone: string; user_id?: string }>>,
): Promise<{ planned: Array<PlannedInstantAlert>; skipped: number }> {
  const planned: Array<PlannedInstantAlert> = [];
  let skipped = 0;
  const acceptedThisRun = new Map<string, Array<InstantAlertLogRow>>();
  for (const candidate of candidates) {
    const throttleHours = dedupeWindowHours(candidate, now);
    const runKey = [
      candidate.rule_type,
      candidate.client_id,
      candidate.campaign_key || "",
    ].join("|");
    const earlier = acceptedThisRun.get(runKey) || [];
    const delivered = await ownRecentDeliveries(
      input,
      candidate,
      throttleHours,
      now,
    );
    if (!delivered) {
      skipped += 1;
      continue;
    }

    const agencyId = input.snapshots.find(
      (snapshot) => snapshot.client_id === candidate.client_id,
    )?.agency_id;
    const due = phonesStillDue(
      candidate,
      (await recipientsFor(candidate, agencyId))
        .filter((row) => isInAudience(candidate.audience, row.user_id))
        .map((row) => row.phone),
      [...earlier, ...delivered],
    );
    const recipients = await withoutPhonesAlertedElsewhere(
      input,
      candidate,
      agencyId,
      due.map((phone) => ({ phone })),
      throttleHours,
      now,
    );
    if (!recipients.length) {
      skipped += 1;
      continue;
    }

    const phones = recipients.map((row) => row.phone);
    acceptedThisRun.set(runKey, [
      {
        fingerprint: candidate.fingerprint,
        severity_score: candidate.severity_score,
        recipient_phone: joinRecipientPhones(phones),
      },
      ...earlier,
    ]);
    planned.push({ candidate, recipients: phones, sentTo: [] });
  }

  return { planned, skipped };
}

/**
 * The rule's throttle window, widened for a lost connection to reach back to
 * when it was lost (AIO-342). Its fingerprint names that disconnect, so it is
 * sent once per disconnect however long it lasts.
 */
export function dedupeWindowHours(
  candidate: Pick<PulseInstantAlertCandidate, "rule_type" | "open_since">,
  now: Date,
): number {
  const ruleHours = RULE_THROTTLE_HOURS[candidate.rule_type];
  const since = candidate.open_since ? Date.parse(candidate.open_since) : NaN;
  if (Number.isNaN(since)) {
    return ruleHours;
  }
  const openHours = Math.ceil((now.getTime() - since) / 3_600_000) + 1;
  return Math.max(ruleHours, openHours);
}
