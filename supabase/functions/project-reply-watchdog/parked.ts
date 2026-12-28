/**
 * Keeps the promise a parked message's chat was given (hand-off-reply.ts): a message the project
 * could not take is tried again on each run for PARKED_RETRY_MS, once, oldest first. One still
 * waiting after that is too old to act on by itself, so it is dropped and its chat is told to
 * send it again.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import { fitsFollowup } from "../_shared/agent-channel/claude-session.ts";
import type { ProjectRoute } from "../_shared/project-routes/route.ts";
import { loadRoute } from "./takeover.ts";
import {
  deliverParked,
  moveParked,
  PARKED_PER_RUN,
  type ParkedRequest,
  parkedBetween,
  type SendResult,
} from "./parked-queue.ts";
import {
  delayedPrompt,
  droppedLine,
  tellChat,
  unconfirmedLine,
} from "./parked-words.ts";

/** How long a parked message is tried again. */
export const PARKED_RETRY_MS = 60 * 60_000;
/** Older parked messages belong to no recent chat: they are left alone, untold. */
const OLDEST_PARKED_MS = 24 * 60 * 60_000;
/** The two sends, injectable for tests. */
export type ParkedSends = {
  deliver: (
    sb: DbClient,
    request: ParkedRequest,
    route: ProjectRoute,
    prompt: string,
  ) => Promise<SendResult>;
  tell: typeof tellChat;
};

const LIVE: ParkedSends = { deliver: deliverParked, tell: tellChat };

/** How one message's step ended; a waiting one stays parked for the next run. */
type Step = "resent" | "dropped" | "waiting";

/** Sends the parked messages again and drops the old ones; returns how many of each. */
export async function resendParked(
  sb: DbClient,
  sends: ParkedSends = LIVE,
  clock: () => number = Date.now,
): Promise<{ resent: number; dropped: number }> {
  const counts = { resent: 0, dropped: 0, waiting: 0 };
  const start = clock();
  for (const request of await parkedBetween(sb, {
    from: start - OLDEST_PARKED_MS,
    to: start - PARKED_RETRY_MS,
  })) {
    counts[await logged(request, () => drop(sb, request, sends))] += 1;
  }
  // A route that refused one message refuses the next: its others wait, in order, and leave the
  // run to other routes. Read one at a time, since a send can take minutes and a message may
  // pass the hour meanwhile.
  const refusing = new Set<string>();
  for (let tries = 0; tries < PARKED_PER_RUN; tries += 1) {
    const now = clock();
    const range = { from: now - PARKED_RETRY_MS, to: now };
    const [request] = await parkedBetween(sb, range, 1, refusing);
    if (!request) {
      break;
    }
    const step = await logged(request, () => resend(sb, request, now, sends));
    counts[step] += 1;
    if (step === "waiting") {
      refusing.add(request.route_id);
    }
  }
  return { resent: counts.resent, dropped: counts.dropped };
}

/** Runs one message's step; a failure is logged and counts as waiting. */
async function logged(
  request: ParkedRequest,
  step: () => Promise<Step>,
): Promise<Step> {
  try {
    return await step();
  } catch (error) {
    console.error(
      "[project-reply-watchdog] parked message failed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
    return "waiting";
  }
}

/**
 * Closes a message that will not be sent and tells its chat to send it again. The line is not
 * retried: a send that timed out may have arrived, and would repeat on every run.
 */
async function drop(
  sb: DbClient,
  request: ParkedRequest,
  sends: ParkedSends,
): Promise<Step> {
  const route = await loadRoute(sb, request, { evenInactive: true });
  const closed = await moveParked(sb, request, "parked", {
    status: "failed",
    error: "not delivered; the chat was asked to send it again",
    parked_prompt: null,
  });
  if (!closed) {
    return "waiting";
  }
  if (route) {
    await sends.tell(sb, request, route, droppedLine(route, request));
  }
  return "dropped";
}

/**
 * Sends one parked message into the route's current session. The route's engine is not asked:
 * the message was already on its way to the project when it was parked.
 */
async function resend(
  sb: DbClient,
  request: ParkedRequest,
  now: number,
  sends: ParkedSends,
): Promise<Step> {
  const route = await loadRoute(sb, request);
  if (!route || !request.parked_prompt) {
    return "waiting";
  }
  const prompt = delayedPrompt(request.parked_prompt, request.created_at, now);
  // The late note can push a prompt over the queue's limit; no later run would fit it either.
  if (!fitsFollowup(prompt)) {
    return await drop(sb, request, sends);
  }
  // Settled before the send: a run that dies midway must never send it twice. The spent watch
  // goes too, or this run's sent message would count as unanswered since it was written.
  const taken = await moveParked(sb, request, "parked", {
    status: "sent",
    error: "parked; sent again by the watchdog",
    watch: null,
  });
  if (!taken) {
    return "waiting";
  }
  const result = await sends.deliver(sb, request, route, prompt);
  console.log("[project-reply-watchdog] parked", request.id, result);
  if (result === "refused") {
    await moveParked(sb, request, "sent", { status: "parked" });
    return "waiting";
  }
  await moveParked(sb, request, "sent", { parked_prompt: null });
  if (result === "unconfirmed") {
    await sends.tell(sb, request, route, unconfirmedLine(route, request));
  }
  return "resent";
}
