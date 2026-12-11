import type { SupabaseRest } from "../supabaseRest.ts";
import type { RunCommand } from "./cli.ts";

/**
 * How long before the sign-in's last possible end the owner is warned. A claude.ai sign-in
 * ends somewhere in a window of a few days that renewing does not move, and `--cloud` accepts
 * no other credential (a `claude setup-token` token is refused), so the owner signs in again.
 */
const WARN_DAYS = Number(process.env.CLAUDE_AUTH_WARN_DAYS) || 5;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The fields of `claude auth status --json` the check reads. */
type AuthStatus = {
  loggedIn?: boolean;
  authMethod?: string;
  loginExpiresAt?: string | null;
};

/** The owner's hour for the alert: no message reaches him at night. */
const ALERT_HOUR = 9;
const ALERT_ZONE = "Asia/Jerusalem";

/** True during the owner's alert hour, so an hourly check alerts once a day. */
export function isAlertHour(now: number): boolean {
  const hour = new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    hourCycle: "h23",
    timeZone: ALERT_ZONE,
  }).format(now);
  return Number(hour) === ALERT_HOUR;
}

/** The auth methods `claude -p --cloud` can send with. */
const CLOUD_AUTH = "claude.ai";

/** Why the worker's Claude sign-in needs attention, or null while it is fine. */
export function authProblem({
  status,
  now,
  warnDays = WARN_DAYS,
}: {
  status: AuthStatus | null;
  now: number;
  warnDays?: number;
}): string | null {
  if (!status?.loggedIn) {
    return "העובד לא מחובר ל-Claude, וההודעות מוואטסאפ לפרויקטים לא נמסרות.";
  }
  if (status.authMethod !== CLOUD_AUTH) {
    return `העובד מחובר ב-${status.authMethod ?? "שיטה לא ידועה"}, ואיתה אי אפשר לשלוח לטרדים בענן. צריך להתחבר מחדש עם claude auth login.`;
  }
  const end = Date.parse(status.loginExpiresAt ?? "");
  if (!Number.isFinite(end) || end - now > warnDays * DAY_MS) {
    return null;
  }
  const date = new Date(end).toISOString().slice(0, 10);
  return `החיבור של העובד ל-Claude נגמר עד ${date}. צריך להתחבר מחדש עם claude auth login בקונטיינר.`;
}

/** Reads `claude auth status --json`; null when the CLI did not answer with JSON. */
export async function readAuthStatus(
  run: RunCommand,
): Promise<AuthStatus | null> {
  const { stdout } = await run("claude", ["auth", "status", "--json"], 15_000);
  try {
    return JSON.parse(stdout) as AuthStatus;
  } catch {
    return null;
  }
}

/**
 * Checks the sign-in and logs the result; when it needs attention during the alert hour, it
 * also sends the owner one WhatsApp through claude_notify_david. Run hourly, so a problem
 * repeats once a day until it is fixed.
 */
export async function checkAuth({
  db,
  run,
  target,
  now = Date.now,
  log = () => {},
}: {
  db: Pick<SupabaseRest, "rpc">;
  run: RunCommand;
  target: string;
  now?: () => number;
  log?: (line: string) => void;
}): Promise<string | null> {
  const problem = authProblem({
    status: await readAuthStatus(run),
    now: now(),
  });
  if (!problem) {
    log("auth ok");
    return null;
  }
  log(`auth needs attention: ${problem}`);
  if (!isAlertHour(now())) {
    return problem;
  }
  await db.rpc("claude_notify_david", {
    p_message: `התראה מעובד ה-Claude (${target}):\n${problem}`,
  });
  return problem;
}
