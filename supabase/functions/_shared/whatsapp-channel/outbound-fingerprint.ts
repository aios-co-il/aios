/**
 * Short-lived record of outbound WhatsApp text we are sending or just sent, so a Manus
 * self-chat mirror is recognized before chat_messages has the row (QA F1).
 */
import { privateEchoChatKey } from "./chat-key.ts";
import { PRIVATE_ECHO_WINDOW_MS } from "./echo-window.ts";

export type OutboundFingerprint = {
  tenantId: string;
  /** Private chat counterpart phone or remote JID (normalized by callers). */
  chatKey: string;
  messageText: string;
  recordedAtMs: number;
};

const recentOutbounds: Array<OutboundFingerprint> = [];
const MAX_ENTRIES = 400;

function prune(nowMs: number): void {
  const cutoff = nowMs - PRIVATE_ECHO_WINDOW_MS;
  while (
    recentOutbounds.length > 0 &&
    recentOutbounds[0].recordedAtMs < cutoff
  ) {
    recentOutbounds.shift();
  }
  while (recentOutbounds.length > MAX_ENTRIES) {
    recentOutbounds.shift();
  }
}

/** Call immediately before or when dispatching an outbound segment. */
export function recordOutboundFingerprint(
  entry: Omit<OutboundFingerprint, "recordedAtMs">,
  now: Date = new Date(),
): void {
  const nowMs = now.getTime();
  prune(nowMs);
  recentOutbounds.push({
    ...entry,
    chatKey: privateEchoChatKey(entry.chatKey),
    recordedAtMs: nowMs,
  });
}

/** Whether we recently sent this exact text to this chat under this tenant. */
export function matchesOutboundFingerprint(
  check: Omit<OutboundFingerprint, "recordedAtMs">,
  now: Date = new Date(),
): boolean {
  prune(now.getTime());
  const scopedKey = privateEchoChatKey(check.chatKey);
  return recentOutbounds.some(
    (row) =>
      row.tenantId === check.tenantId &&
      row.chatKey === scopedKey &&
      row.messageText === check.messageText,
  );
}

/** Test-only: clear the in-memory store. */
export function clearOutboundFingerprintsForTests(): void {
  recentOutbounds.length = 0;
}
