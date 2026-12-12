// Parliament state: seats and rounds from config, answers and failures per
// seat, and when the debate may move on.

import type { Json } from "../../database.types.ts";
import type { ChannelProvider } from "../types.ts";

export function parliamentSeatsFromConfig(
  config: Record<string, unknown> | null | undefined,
): Array<ChannelProvider> {
  const raw = Array.isArray(config?.seats)
    ? config!.seats
    : ["cursor", "grok", "codex"];
  const allowed = new Set<ChannelProvider>([
    "cursor",
    "grok",
    "codex",
    "claude",
    "chatgpt",
  ]);
  const seats = raw
    .map((s) => String(s) as ChannelProvider)
    .filter((s) => allowed.has(s))
    .slice(0, 4);
  return seats.length ? seats : ["cursor", "grok", "codex"];
}

export function parliamentRounds(
  config: Record<string, unknown> | null | undefined,
): number {
  const n = Number(config?.rounds ?? 1);
  if (!Number.isFinite(n)) {
    return 1;
  }
  return Math.min(2, Math.max(1, Math.floor(n)));
}

export type ParliamentSeatState = {
  provider: ChannelProvider;
  sessionId?: string;
  round1?: string;
  round2?: string;
  failed?: boolean;
  error?: string;
};

export type ParliamentState = {
  round: number;
  max_rounds: number;
  seats: Record<string, ParliamentSeatState>;
  status: "round1" | "round2" | "synthesizing" | "done" | "cancelled";
  topic: string;
  tools: "read_only" | "write";
};

export function recordParliamentAnswer(
  state: ParliamentState,
  provider: ChannelProvider,
  content: string,
  round: number,
): ParliamentState {
  const next: ParliamentState = {
    ...state,
    seats: {
      ...state.seats,
      [provider]: { ...(state.seats[provider] || { provider }) },
    },
  };
  const seat = next.seats[provider];
  if (round <= 1) {
    seat.round1 = content;
  } else {
    seat.round2 = content;
  }
  return next;
}

export function markParliamentFailed(
  state: ParliamentState,
  provider: ChannelProvider,
  error: string,
): ParliamentState {
  return {
    ...state,
    seats: {
      ...state.seats,
      [provider]: {
        ...(state.seats[provider] || { provider }),
        failed: true,
        error,
      },
    },
  };
}

export function livingSeats(
  state: ParliamentState,
): Array<ParliamentSeatState> {
  return Object.values(state.seats).filter((s) => !s.failed);
}

export function canAdvanceToReview(state: ParliamentState): boolean {
  if (state.status !== "round1") {
    return false;
  }
  const living = livingSeats(state);
  if (!living.length) {
    return false;
  }
  return living.every((s) => !!s.round1 || s.failed);
}

export function canSynthesize(state: ParliamentState): boolean {
  if (state.status === "done" || state.status === "cancelled") {
    return false;
  }
  const living = livingSeats(state);
  if (!living.length) {
    return false;
  }
  if (state.max_rounds <= 1) {
    return living.every((s) => !!s.round1 || s.failed);
  }
  return living.every((s) => !!s.round2 || !!s.round1 || s.failed);
}

/** Preserve run metadata while storing a JSON-compatible parliament state. */
export function withParliamentContext(
  context: unknown,
  state: ParliamentState,
): Json {
  const previous = context && typeof context === "object" ? context : {};
  return { ...previous, parliament: state };
}
