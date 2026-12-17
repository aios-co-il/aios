/**
 * Detects outbound agent reply shape from configured route labels (any script), for tests
 * and optional diagnostics — not used to drop inbound text without an outbound match (QA F1).
 */

/** Escapes a string for use inside a RegExp character class is not needed; whole-label match. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * True when the message is a multiline "{label}:\\n{body}" agent reply for one of the labels.
 */
export function isConfiguredRouteLabelReply(
  messageText: string,
  routeLabels: Array<string>,
): boolean {
  const trimmed = messageText.trim();
  const newline = trimmed.indexOf("\n");
  if (newline <= 0) {
    return false;
  }
  const head = trimmed.slice(0, newline).trimEnd();
  if (!head.endsWith(":")) {
    return false;
  }
  const label = head.slice(0, -1).trim();
  if (!label || !trimmed.slice(newline + 1).trim()) {
    return false;
  }
  const allowed = new Set(
    routeLabels.map((name) => name.trim()).filter((name) => name.length > 0),
  );
  return allowed.has(label);
}

/** Builds a multiline agent-reply tester from dynamic route labels. */
export function agentReplyLabelPattern(
  routeLabels: Array<string>,
): RegExp | null {
  const names = routeLabels.map((name) => name.trim()).filter(Boolean);
  if (names.length === 0) {
    return null;
  }
  const alternation = names.map((name) => escapeRegExp(name)).join("|");
  return new RegExp(`^(?:${alternation}):\\n[^\\s]`, "u");
}
