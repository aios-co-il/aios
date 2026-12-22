/**
 * What the collector does with a group window (deterministic). Messages from
 * before a person's last card entry are covered by it and left out
 * (uncovered); for the rest:
 * - nothing substantive: the card is current, the watermark moves on;
 * - fewer than MIN_SUBSTANTIVE substantive messages: wait for more (the
 *   watermark stays, the lookback still bounds the window);
 * - otherwise: digest it (one model call).
 */
import { type CardEntry, lastHumanUpdate } from "./card-entries.ts";
import { type GroupWindow, substantive } from "./windows.ts";

export const MIN_SUBSTANTIVE = 3;

export type WindowAction = "advance" | "wait" | "digest";

/**
 * The window without the messages a person's card entry already covers. Its
 * last message stays, so a settled window still moves the watermark past them.
 */
export function uncovered(
  window: GroupWindow,
  entries: Array<CardEntry>,
): GroupWindow {
  const covered = lastHumanUpdate(entries, window.clientId);
  return {
    ...window,
    messages: window.messages.filter((m) => Date.parse(m.at) >= covered),
  };
}

/** The action for one window of uncovered messages. */
export function gateWindow(window: GroupWindow): WindowAction {
  const counted = substantive(window).length;
  if (!counted) {
    return "advance";
  }
  return counted < MIN_SUBSTANTIVE ? "wait" : "digest";
}
