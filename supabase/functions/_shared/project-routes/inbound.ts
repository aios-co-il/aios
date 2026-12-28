/**
 * The private message itself on Carmen's line (aios#1624): what it quotes, and its reaction.
 * A listed phone's message gets 👀 when it arrives, then ✅ once a project or Carmen took it, or
 * ❌ when that failed, so the user knows at once that it landed.
 */

export const REACTION = {
  seen: "👀",
  done: "✅",
  failed: "❌",
  none: "",
} as const;

/** 👀 stays on the message at least this long, so the person sees it before the verdict. */
const MIN_SEEN_MS = 800;

/** The verdict for a hand-off: a parked message has not reached the project yet, so ❌. */
export function handOffEmoji(status: string): string {
  return status === "failed" || status === "parked"
    ? REACTION.failed
    : REACTION.done;
}

/** The message as the line received it; the webhook builds it for its provider. */
export type InboundMessage = {
  /** The text of the message it replies to, or null. */
  quotedBody: string | null;
  /** Sets the message's reaction ("" clears it); false when the line did not. */
  react(emoji: string): Promise<boolean>;
  /** Whether 👀 went on: set by markSeen, read before a later verdict. */
  seen?: Promise<boolean>;
  /** When the line took 👀, in epoch milliseconds: the verdict waits MIN_SEEN_MS from it. */
  seenAt?: number;
};

/** A message and its Carmen verdict, as the webhook holds it whether or not it can react. */
export type InboundHandle = InboundMessage & {
  /** Puts 👀 on the message once Carmen answers it; a second call does nothing. */
  seenByCarmen(): void;
  /** Replaces 👀 with Carmen's verdict and returns her outcome (settleCarmenTurn). */
  settleCarmenTurn(turn: CarmenTurn): Promise<string | null>;
};

/** The handle of a message; without a way to react, it only passes Carmen's outcome on. */
export function inboundHandle(
  quotedBody: string | null,
  react: ((emoji: string) => Promise<boolean>) | null,
): InboundHandle {
  const handle: InboundHandle = {
    quotedBody,
    react: react ?? (() => Promise.resolve(false)),
    seenByCarmen: () => {
      if (!handle.seen) {
        markSeen(handle);
      }
    },
    settleCarmenTurn: (turn) => settleCarmenTurn(handle, turn),
  };
  return handle;
}

/** Puts 👀 on the message without waiting for it; the verdict waits instead. */
export function markSeen(inbound: InboundMessage): Promise<boolean> {
  inbound.seen = inbound.react(REACTION.seen).then((accepted) => {
    inbound.seenAt = Date.now();
    return accepted;
  });
  return inbound.seen;
}

/** Replaces 👀 with the verdict; false when there was no 👀 or the line refused. */
export async function settleReaction(
  inbound: InboundMessage | null | undefined,
  emoji: string,
): Promise<boolean> {
  if (!inbound?.seen || !(await inbound.seen)) {
    return false;
  }
  const shownFor = Date.now() - (inbound.seenAt ?? 0);
  if (shownFor < MIN_SEEN_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_SEEN_MS - shownFor));
  }
  return inbound.react(emoji);
}

/** Carmen's turn as the webhook got it back. */
type CarmenTurn = { handled: false } | { handled: true; outcome: string };

/**
 * Replaces 👀 with Carmen's verdict and returns her outcome: ✅ when she answered, ❌ on an
 * error, and no reaction when she left the message to someone else.
 */
export async function settleCarmenTurn(
  inbound: InboundMessage | null | undefined,
  turn: CarmenTurn,
): Promise<string | null> {
  const outcome = turn.handled ? turn.outcome : null;
  const emoji =
    outcome === "error"
      ? REACTION.failed
      : outcome && outcome !== "deferred_to_other_carmen"
        ? REACTION.done
        : REACTION.none;
  await settleReaction(inbound, emoji);
  return outcome;
}
