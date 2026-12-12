// Claude session worker (AIO-600). Sends each queued Claude Direct follow-up into the cloud
// session its conversation already has, through the Claude CLI signed in on this machine.
// The claim gives out one message per session at a time, so a conversation's follow-ups arrive in
// the order they were sent; one slot is enough for the single Claude account this worker serves.
import { runSlots } from "../loop.ts";
import { createSupabaseRest } from "../supabaseRest.ts";
import { loadTargets } from "../targets.ts";
import { checkAuth, notifyRouteSession } from "./auth-check.ts";
import { runCommand, sendToCloudSession } from "./cli.ts";
import { deliverNext } from "./deliver.ts";
import { queueWakeups } from "./realtime.ts";

/**
 * Realtime wakes the worker as soon as a message is queued; the poll is the fallback for a
 * missed event. The edge function stops waiting for a claim after 8 s, so it stays well inside.
 */
const POLL_MS = Number(process.env.POLL_MS) || 2000;
const WORKER_ID = process.env.WORKER_ID || `claude-session-${process.pid}`;

const [target] = loadTargets();
const db = createSupabaseRest({
  url: target.url,
  serviceRoleKey: target.serviceRoleKey,
});

const wakeups = queueWakeups({
  url: target.url,
  serviceRoleKey: target.serviceRoleKey,
  log: (line) => console.log(`[claude-session] ${line}`),
});

let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    stopping = true;
    clearInterval(authTimer);
    wakeups.close();
  });
}

console.log(`[claude-session] ${WORKER_ID} serving ${target.name}`);

/** The sign-in is checked at start and hourly; an alert goes out at most once a day. */
const AUTH_CHECK_MS = 60 * 60 * 1000;
/** The Carmen project route whose session renews the sign-in; unset, alerts go to the owner. */
const AUTH_NOTIFY_ROUTE = process.env.CLAUDE_AUTH_NOTIFY_ROUTE_ID?.trim();
function runAuthCheck() {
  checkAuth({
    db,
    run: runCommand,
    target: target.name,
    notifyProject: AUTH_NOTIFY_ROUTE
      ? (message) =>
          notifyRouteSession({
            db,
            routeId: AUTH_NOTIFY_ROUTE,
            message,
            send: sendToCloudSession,
          })
      : undefined,
    log: (line) => console.log(`[claude-session] ${line}`),
  }).catch((error) => console.error("[claude-session] auth check", error));
}
runAuthCheck();
const authTimer = setInterval(runAuthCheck, AUTH_CHECK_MS);
await runSlots({
  concurrency: 1,
  shouldStop: () => stopping,
  sleep: () => wakeups.wait(POLL_MS),
  onError: (error) => console.error("[claude-session]", error),
  processOne: () =>
    deliverNext({
      db,
      workerId: `${WORKER_ID}-${target.name}`,
      send: sendToCloudSession,
      log: (line) => console.log(`[claude-session] ${line}`),
    }),
});
