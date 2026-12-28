/**
 * Prefix of an `automation_logs.error_message` for a run skipped before its
 * first step, so nothing reached the lead. The enroll dialog (AIO-707) and the
 * entry count read it to tell such rows from runs that did start.
 */
export const SKIPPED_RUN_PREFIX = "דולג: ";

/** The log message for a run skipped before its first step. */
export function skipLogMessage(reason: string): string {
  return `${SKIPPED_RUN_PREFIX}${reason}`;
}

/** Whether a log row records a run skipped before its first step. */
export function isSkippedRunLog(errorMessage: string | null): boolean {
  return errorMessage?.startsWith(SKIPPED_RUN_PREFIX) ?? false;
}
