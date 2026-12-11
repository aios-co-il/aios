import type { SupabaseRest } from "../supabaseRest.ts";
import type { RunCommand } from "./cli.ts";

/** How long before the sign-in ends the owner is warned. */
const WARN_DAYS = Number(process.env.CLAUDE_AUTH_WARN_DAYS) || 14;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The fields of `claude auth status --json` the check reads. */
type AuthStatus = { loggedIn?: boolean; loginExpiresAt?: string | null };

/**
 * Why the worker's Claude sign-in needs attention, or null while it is fine. A long-lived token
 * (`claude setup-token`) reports no end date, so its end date comes from CLAUDE_TOKEN_EXPIRES_AT,
 * set when the token is issued.
 */
export function authProblem({
  status,
  tokenExpiresAt,
  now,
  warnDays = WARN_DAYS,
}: {
  status: AuthStatus | null;
  tokenExpiresAt: string | undefined;
  now: number;
  warnDays?: number;
}): string | null {
  if (!status?.loggedIn) {
    return "העובד לא מחובר ל-Claude, וההודעות מוואטסאפ לפרויקטים לא נמסרות.";
  }
  const ends = [status.loginExpiresAt, tokenExpiresAt]
    .map((value) => Date.parse(value ?? ""))
    .filter((value) => Number.isFinite(value));
  if (ends.length === 0) {
    return null;
  }
  const end = Math.min(...ends);
  if (end - now > warnDays * DAY_MS) {
    return null;
  }
  const date = new Date(end).toISOString().slice(0, 10);
  return `החיבור של העובד ל-Claude פג ב-${date}. צריך להריץ claude setup-token ולעדכן את קובץ ההגדרות שלו.`;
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
 * Checks the sign-in and, when it needs attention, sends the owner one WhatsApp through
 * claude_notify_david. Runs once a day, so a problem repeats daily until it is fixed.
 */
export async function checkAuth({
  db,
  run,
  target,
  tokenExpiresAt = process.env.CLAUDE_TOKEN_EXPIRES_AT,
  now = Date.now,
  log = () => {},
}: {
  db: Pick<SupabaseRest, "rpc">;
  run: RunCommand;
  target: string;
  tokenExpiresAt?: string;
  now?: () => number;
  log?: (line: string) => void;
}): Promise<string | null> {
  const problem = authProblem({
    status: await readAuthStatus(run),
    tokenExpiresAt,
    now: now(),
  });
  if (!problem) {
    log("auth ok");
    return null;
  }
  log(`auth needs attention: ${problem}`);
  await db.rpc("claude_notify_david", {
    p_message: `התראה מעובד ה-Claude (${target}):\n${problem}`,
  });
  return problem;
}
