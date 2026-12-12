import type { SupabaseRest } from "../supabaseRest.ts";
import type { RunCommand, SendToCloudSession } from "./cli.ts";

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

/** Under this much time left, a renewal the project has not done goes to the owner. */
const URGENT_MS = DAY_MS;

/**
 * What needs attention in the worker's Claude sign-in. An urgent problem stops deliveries now
 * or within a day, so it goes to the owner; any other is the project's to fix.
 */
export type AuthProblem = { message: string; urgent: boolean };

/** Why the worker's Claude sign-in needs attention, or null while it is fine. */
export function authProblem({
  status,
  now,
  warnDays = WARN_DAYS,
}: {
  status: AuthStatus | null;
  now: number;
  warnDays?: number;
}): AuthProblem | null {
  if (!status?.loggedIn) {
    return {
      message:
        "העובד לא מחובר ל-Claude, וההודעות מוואטסאפ לפרויקטים לא נמסרות.",
      urgent: true,
    };
  }
  if (status.authMethod !== CLOUD_AUTH) {
    return {
      message: `העובד מחובר ב-${status.authMethod ?? "שיטה לא ידועה"}, ואיתה אי אפשר לשלוח לטרדים בענן. צריך להתחבר מחדש עם claude auth login.`,
      urgent: true,
    };
  }
  const end = Date.parse(status.loginExpiresAt ?? "");
  if (!Number.isFinite(end) || end - now > warnDays * DAY_MS) {
    return null;
  }
  const date = new Date(end).toISOString().slice(0, 10);
  return {
    message: `החיבור של העובד ל-Claude נגמר עד ${date}. צריך להתחבר מחדש עם claude auth login בקונטיינר.`,
    urgent: end - now <= URGENT_MS,
  };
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
 * Checks the sign-in and logs the result. When it needs attention during the alert hour, a
 * problem that is not urgent goes to the project that renews the sign-in (notifyProject); an
 * urgent one, or one the project could not be told about, goes to the owner as one WhatsApp
 * through claude_notify_david. Run hourly, so a problem repeats once a day until it is fixed.
 */
export async function checkAuth({
  db,
  run,
  target,
  notifyProject,
  now = Date.now,
  log = () => {},
}: {
  db: Pick<SupabaseRest, "rpc">;
  run: RunCommand;
  target: string;
  notifyProject?: (message: string) => Promise<void>;
  now?: () => number;
  log?: (line: string) => void;
}): Promise<AuthProblem | null> {
  const problem = authProblem({
    status: await readAuthStatus(run),
    now: now(),
  });
  if (!problem) {
    log("auth ok");
    return null;
  }
  log(`auth needs attention: ${problem.message}`);
  if (!isAlertHour(now())) {
    return problem;
  }
  const text = `התראה מעובד ה-Claude (${target}):\n${problem.message}`;
  if (!problem.urgent && notifyProject) {
    try {
      await notifyProject(text);
      log("auth alert sent to the project");
      return problem;
    } catch (error) {
      log(
        `auth alert to the project failed, alerting the owner: ${String(error)}`,
      );
    }
  }
  await db.rpc("claude_notify_david", { p_message: text });
  return problem;
}

/**
 * Hands an alert to the session a Carmen project route points at, through the worker's own
 * `--cloud` send, which still works while the sign-in is only near its end. Rejects when the
 * route has no session or the send fails, so the caller alerts the owner instead.
 */
export async function notifyRouteSession({
  db,
  routeId,
  message,
  send,
}: {
  db: Pick<SupabaseRest, "select">;
  routeId: string;
  message: string;
  send: SendToCloudSession;
}): Promise<void> {
  const rows = await db.select(
    "carmen_project_routes",
    `select=cloud_session_id&id=eq.${encodeURIComponent(routeId)}&limit=1`,
  );
  const sessionId = Array.isArray(rows)
    ? (rows[0] as { cloud_session_id?: unknown } | undefined)?.cloud_session_id
    : undefined;
  if (typeof sessionId !== "string" || !sessionId) {
    throw new Error("the route has no session");
  }
  await send({
    sessionId,
    prompt: `${message}\n\nחדשו את החיבור לפי הנוהל (claude auth login בקונטיינר, אישור קבוע של דוד), ובדקו שליחה אמיתית. דוד יקבל התראה רק אם יישארו פחות מ-24 שעות.`,
  });
}
