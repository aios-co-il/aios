/**
 * A stopped ad account that ad-account-watch already tells a person about is
 * left out of that person's instant pulse alert. Everyone else on the pulse
 * still gets it, and that person still gets the client's other issues.
 */
import type {
  CriticalIssueLike,
  PulseInstantAlertCandidate,
} from "./instant-alert-types.ts";

/** The campaign_alerts types that ad-account-watch reports by itself. */
const WATCHED_ALERT_TYPES = new Set([
  "account_disabled",
  "ad_account_billing_issue",
]);

/** True for an account-wide stop that ad-account-watch reports. */
export function isWatchedAccountIssue(
  issue: Pick<CriticalIssueLike, "alertType">,
): boolean {
  return WATCHED_ALERT_TYPES.has(issue.alertType ?? "");
}

/**
 * The client's connection alert as `build` makes it from its issues. When
 * watchers were already told about one of them, it becomes two alerts: the
 * whole one for everyone else, and one without it for the watchers.
 */
export function withoutWatchedRepeats(
  issues: Array<CriticalIssueLike>,
  watcherIds: Array<string>,
  build: (
    issues: Array<CriticalIssueLike>,
  ) => PulseInstantAlertCandidate | null,
): Array<PulseInstantAlertCandidate> {
  const whole = build(issues);
  if (!whole) {
    return [];
  }
  if (!watcherIds.length || !issues.some(isWatchedAccountIssue)) {
    return [whole];
  }
  const rest = build(issues.filter((issue) => !isWatchedAccountIssue(issue)));
  return [
    { ...whole, audience: { except: watcherIds } },
    ...(rest ? [{ ...rest, audience: { only: watcherIds } }] : []),
  ];
}

/** True when the alert is for this recipient. */
export function isInAudience(
  audience: PulseInstantAlertCandidate["audience"],
  userId: string | undefined,
): boolean {
  if (!audience) {
    return true;
  }
  return "only" in audience
    ? !!userId && audience.only.includes(userId)
    : !userId || !audience.except.includes(userId);
}
