/**
 * Keeps the latest full pulse digest in the shared memory of each person Carmen reports to
 * (aios#1752), every time the snapshots are refreshed, so Lilo and Carmen answer "how are the
 * campaigns" at once from it. Only a full-org run counts: a preview or a run for one
 * campaigner holds part of the picture.
 */
import { rememberDaily } from "../_shared/carmen/shared-memory.ts";
import type { CarmenReportRecipient } from "../_shared/carmen-report-recipients/resolve.ts";
import type { DbClient } from "../_shared/supabase-clients.ts";

/** Saves the digest for every report recipient with a login; returns how many were saved. */
export async function rememberPulseDigest(
  db: DbClient,
  input: {
    tenantId: string;
    recipients: ReadonlyArray<Pick<CarmenReportRecipient, "user_id">>;
    digest: string;
    /** False for a preview or a one-campaigner run. */
    fullOrg: boolean;
  },
  remember: typeof rememberDaily = rememberDaily,
): Promise<number> {
  if (!input.fullOrg || !input.digest.trim()) {
    return 0;
  }
  const users = new Set(
    input.recipients.flatMap((recipient) =>
      recipient.user_id ? [recipient.user_id] : [],
    ),
  );
  let saved = 0;
  for (const userId of users) {
    if (
      await remember(db, {
        tenantId: input.tenantId,
        userId,
        kind: "pulse",
        content: input.digest,
      })
    ) {
      saved += 1;
    }
  }
  return saved;
}
