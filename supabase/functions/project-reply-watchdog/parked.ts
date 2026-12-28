/**
 * Keeps the promise a parked message's chat was given (hand-off-reply.ts): a message the project
 * could not take is tried again on each run for PARKED_RETRY_MS, once, oldest first. One still
 * waiting after that is too old to act on by itself, so it is dropped and its chat is told to
 * send it again.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { ProjectRoute } from "../_shared/project-routes/route.ts";
import { loadRoute } from "./takeover.ts";
import {
  deliverParked,
  moveParked,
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

/** Sends the parked messages again and drops the old ones; returns how many of each. */
export async function resendParked(
  sb: DbClient,
  now: number,
  sends: ParkedSends = LIVE,
): Promise<{ resent: number; dropped: number }> {
  const dropped = await dropOld(sb, now, sends);
  let resent = 0;
  // A route that refused one message refuses the next: the rest wait, in order.
  const refusing = new Set<string>();
  for (const request of await parkedBetween(sb, now - PARKED_RETRY_MS, now)) {
    if (refusing.has(request.route_id)) {
      continue;
    }
    if (await logged(request, () => resend(sb, request, now, sends))) {
      resent += 1;
    } else {
      refusing.add(request.route_id);
    }
  }
  return { resent, dropped };
}

/** Runs one message's step; a failure is logged and counts as not done. */
async function logged(
  request: ParkedRequest,
  step: () => Promise<boolean>,
): Promise<boolean> {
  try {
    return await step();
  } catch (error) {
    console.error(
      "[project-reply-watchdog] parked message failed",
      request.id,
      error instanceof Error ? error.message : String(error),
    );
    return false;
  }
}

/** Closes the messages past the retry window and tells their chats to send them again. */
async function dropOld(
  sb: DbClient,
  now: number,
  sends: ParkedSends,
): Promise<number> {
  let dropped = 0;
  const old = await parkedBetween(
    sb,
    now - OLDEST_PARKED_MS,
    now - PARKED_RETRY_MS,
  );
  for (const request of old) {
    const done = await logged(request, async () => {
      const route = await loadRoute(sb, request);
      const closed = await moveParked(sb, request, "parked", {
        status: "failed",
        error: "not delivered in time; the chat was asked to send it again",
        parked_prompt: null,
      });
      if (closed && route) {
        await sends.tell(sb, request, route, droppedLine(route, request));
      }
      return closed;
    });
    dropped += done ? 1 : 0;
  }
  return dropped;
}

/** Sends one parked message into the route's current session; true when it is settled. */
async function resend(
  sb: DbClient,
  request: ParkedRequest,
  now: number,
  sends: ParkedSends,
): Promise<boolean> {
  const route = await loadRoute(sb, request);
  if (route?.engine !== "claude" || !request.parked_prompt) {
    return false;
  }
  // Settled before the send: a run that dies midway must never send it twice. The spent watch
  // goes too, or this run's sent message would count as unanswered since it was written.
  const taken = await moveParked(sb, request, "parked", {
    status: "sent",
    error: "parked; sent again by the watchdog",
    watch: null,
  });
  if (!taken) {
    return false;
  }
  const prompt = delayedPrompt(request.parked_prompt, request.created_at, now);
  const result = await sends.deliver(sb, request, route, prompt);
  console.log("[project-reply-watchdog] parked", request.id, result);
  if (result === "refused") {
    await moveParked(sb, request, "sent", { status: "parked" });
    return false;
  }
  await moveParked(sb, request, "sent", { parked_prompt: null });
  if (result === "unconfirmed") {
    await sends.tell(sb, request, route, unconfirmedLine(route, request));
  }
  return true;
}
