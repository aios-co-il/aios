/**
 * One ad account's incident, from the moment it stops until it runs again:
 * a message when it opens, one when a payment warning becomes a stop, one
 * reminder a day later and one when it closes. `pending` is the message that
 * waits to be sent; it survives the night and a failed send.
 */
import { isStopped, type Problem } from "./problem.ts";

const REMINDER_AFTER_MS = 24 * 60 * 60 * 1000;

export type PendingMessage = "opened" | "worse" | "reminder" | "recovered";

export type Incident = {
  /** null: the account runs. */
  problem: string | null;
  opened_at: string | null;
  closed_at: string | null;
  pending: string | null;
  notified_at: string | null;
  reminded_at: string | null;
};

/** The incident after this read, or null when nothing changed. */
export function nextIncident(
  previous: Incident | null,
  problem: Problem | null,
  now: Date,
): Incident | null {
  if (!problem) {
    return previous?.problem
      ? {
          ...previous,
          problem: null,
          closed_at: now.toISOString(),
          pending: "recovered",
        }
      : null;
  }
  if (!previous?.problem) {
    return {
      problem,
      opened_at: now.toISOString(),
      closed_at: null,
      pending: "opened",
      notified_at: null,
      reminded_at: null,
    };
  }
  const worse = !isStopped(previous.problem) && isStopped(problem);
  // An unsent "opened" already tells the current problem; a reminder would call it old.
  if (worse && previous.pending !== "opened") {
    return { ...previous, problem, pending: "worse", reminded_at: null };
  }
  if (reminderDue(previous, now)) {
    return { ...previous, problem, pending: "reminder" };
  }
  return previous.problem === problem ? null : { ...previous, problem };
}

/** A day after the last message about an open incident, once. */
function reminderDue(incident: Incident, now: Date): boolean {
  return (
    !incident.pending &&
    !incident.reminded_at &&
    !!incident.notified_at &&
    now.getTime() - Date.parse(incident.notified_at) >= REMINDER_AFTER_MS
  );
}
