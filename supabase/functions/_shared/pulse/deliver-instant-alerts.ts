/* eslint-disable @typescript-eslint/no-explicit-any */
import type { CarmenReportRecipient } from "../carmen-report-recipients/resolve.ts";
import type { OpenIntegrationDisconnect } from "./connection-disconnects.ts";
import { evaluatePulseInstantAlerts } from "./evaluate-instant-alerts.ts";
import { isPulseAlertHeldForShabbat } from "./instant-alert-shabbat.ts";
import { sendRunMessages } from "./instant-alert-send.ts";
import { resolveInstantAlertRecipients } from "./instant-alert-recipients.ts";
import type {
  CriticalIssueLike,
  PulseSnapshotAlertInput,
  QueueWhatsApp,
} from "./instant-alert-types.ts";
import { planInstantAlerts } from "./plan-instant-alerts.ts";

/** One org's run of instant alerts. */
export type InstantPulseAlertsInput = {
  supabase: any;
  tenantId: string;
  tenantSlug?: string | null;
  /** The organization's name, in the header of each run message. */
  orgName: string;
  /** Whom the organization's Carmen reports to; alerted ahead of the owners and managers. */
  reportRecipients: Array<CarmenReportRecipient>;
  snapshots: Array<PulseSnapshotAlertInput>;
  criticalIssues: Array<CriticalIssueLike>;
  /** The org's own open connection disconnects (loadOpenIntegrationDisconnects). */
  disconnects?: Array<OpenIntegrationDisconnect>;
  rules: unknown;
  queueWhatsApp: QueueWhatsApp;
  /** Clock override for tests. */
  now?: Date;
};

/**
 * Sends a run's instant alerts (AIO-290): plan what goes out, then queue one
 * message per recipient phone with every alert planned for it.
 */
export async function deliverInstantPulseAlerts(
  input: InstantPulseAlertsInput,
): Promise<{
  /** Alerts that reached at least one phone, each logged. */
  sent: number;
  skipped: number;
  /** Run messages queued: at most one per recipient phone. */
  messages: number;
  candidates: number;
  /** Non-critical candidates held for Shabbat (re-evaluated after it). */
  held: number;
}> {
  const now = input.now ?? new Date();
  const evaluated = evaluatePulseInstantAlerts(
    input.snapshots,
    input.criticalIssues,
    input.rules,
    now.getTime(),
    input.disconnects,
    input.tenantSlug ?? null,
  );
  const candidates = evaluated.filter(
    (candidate) => !isPulseAlertHeldForShabbat(candidate, now),
  );
  // Dedupe is per phone, so every candidate needs its recipients: read them
  // once per agency in the run.
  const recipientsByAgency = new Map<
    string,
    ReturnType<typeof resolveInstantAlertRecipients>
  >();
  const plan = await planInstantAlerts(
    input,
    candidates,
    now,
    (_candidate, agencyId) => {
      const key = agencyId ?? "";
      const recipients =
        recipientsByAgency.get(key) ??
        resolveInstantAlertRecipients(
          input.supabase,
          input.tenantId,
          agencyId,
          input.reportRecipients,
          input.tenantSlug,
        );
      recipientsByAgency.set(key, recipients);
      return recipients;
    },
  );
  const { messages } = await sendRunMessages(input, plan.planned, now);
  const sent = plan.planned.filter((item) => item.sentTo.length).length;
  return {
    sent,
    skipped: plan.skipped + plan.planned.length - sent,
    messages,
    candidates: evaluated.length,
    held: evaluated.length - candidates.length,
  };
}
