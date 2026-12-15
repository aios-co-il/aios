/**
 * Builds the full pulse digest and keeps it in the shared memory of each person Carmen reports
 * to (aios#1752), every time the snapshots are refreshed, so Lilo and Carmen answer "how are the
 * campaigns" at once from it. Only a full-org run with snapshots counts: a preview or a run for
 * one campaigner holds part of the picture.
 */
import { buildPulseWhatsAppDigest } from "../_shared/campaign-pulse.ts";
import { rememberDaily } from "../_shared/carmen/daily-memory.ts";
import type { CarmenReportRecipient } from "../_shared/carmen-report-recipients/resolve.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

type DigestArgs = Parameters<typeof buildPulseWhatsAppDigest>;

/** The run's pulse, as the digest reads it. */
export type PulseRun = {
  snapshots: DigestArgs[0];
  dashboardUrl: DigestArgs[1];
  criticalIssues: DigestArgs[2];
  /** False for a preview or a one-campaigner run. */
  fullOrg: boolean;
};

/** The digest, after saving it for every report recipient with a login. */
export async function keptDigest(
  db: DbClient,
  tenantId: string,
  report: { recipients: ReadonlyArray<Pick<CarmenReportRecipient, "user_id">> },
  pulse: PulseRun,
  remember: typeof rememberDaily = rememberDaily,
): Promise<string> {
  const digest = buildPulseWhatsAppDigest(
    pulse.snapshots,
    pulse.dashboardUrl,
    pulse.criticalIssues,
  );
  if (pulse.fullOrg && pulse.snapshots.length && digest.trim()) {
    const users = new Set(
      report.recipients.flatMap((recipient) =>
        recipient.user_id ? [recipient.user_id] : [],
      ),
    );
    for (const userId of users) {
      await remember(db, { tenantId, userId, kind: "pulse", content: digest });
    }
  }
  return digest;
}
