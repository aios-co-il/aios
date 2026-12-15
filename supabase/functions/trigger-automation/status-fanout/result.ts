// Reads the results trigger-automation answers a fan-out with.

/** One entry of trigger-automation's `results`: null when an automation's conditions did not match. */
export type AutomationResult = {
  success?: boolean;
  skipped?: boolean;
  error?: unknown;
} | null;

/** What the fan-out reports in the step's response. */
export type FanoutResult = { fired: true; automations_run: number };

/**
 * Reads trigger-automation's results: how many automations ran, or throws when
 * one failed. An entry that only carries `error` is a rejected run and counts
 * as failed.
 */
export function fanoutResult(
  results: Array<AutomationResult> | undefined,
): FanoutResult {
  const entries = (results || []).filter((result) => result !== null);
  const failed = entries.filter(
    (result) => result.success === false || result.error !== undefined,
  );
  if (failed.length > 0) {
    const reasons = failed.map((result) =>
      typeof result.error === "string" && result.error
        ? result.error
        : "unknown error",
    );
    throw new Error(`status-change automations failed: ${reasons.join(" | ")}`);
  }
  return {
    fired: true,
    automations_run: entries.filter((result) => result.success === true).length,
  };
}
