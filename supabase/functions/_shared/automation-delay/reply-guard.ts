// "Stop if the lead replied": a follow-up after a delay step is not sent to a
// lead who wrote back on WhatsApp while the run waited. trigger-automation
// stores the guard when a delay step pauses a run; automation-delay-worker
// looks for the lead's inbound message before resuming.

/** The lead whose reply ends a paused run, and when the wait started. */
export type LeadReplyGuard = {
  lead_id: string;
  /**
   * ISO time the wait started, cut to the whole second: Meta stores an inbound
   * message at its epoch-second timestamp, so a reply in the same second as
   * the pause must still count. A message at or after it counts as a reply.
   */
  since: string;
};

/**
 * The reply guard a delay step asks for, or null when it does not ask or the
 * run is about no lead.
 */
export function leadReplyGuard(
  stopIfReplied: unknown,
  payload: { lead_id?: unknown } | null | undefined,
  since: Date,
): LeadReplyGuard | null {
  if (stopIfReplied !== true) {
    return null;
  }
  const leadId = payload?.lead_id;
  if (typeof leadId !== "string" || !leadId) {
    return null;
  }
  const wholeSecond = Math.floor(since.getTime() / 1000) * 1000;
  return { lead_id: leadId, since: new Date(wholeSecond).toISOString() };
}

/** Reads a stored guard back, or null when the stored JSON is not a guard. */
export function parseLeadReplyGuard(stored: unknown): LeadReplyGuard | null {
  if (!stored || typeof stored !== "object") {
    return null;
  }
  const guard = stored as Record<string, unknown>;
  if (typeof guard.lead_id !== "string" || !guard.lead_id) {
    return null;
  }
  if (
    typeof guard.since !== "string" ||
    Number.isNaN(Date.parse(guard.since))
  ) {
    return null;
  }
  return { lead_id: guard.lead_id, since: guard.since };
}
