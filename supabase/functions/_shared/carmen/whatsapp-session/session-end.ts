// Permissive end-keywords — any of these closes the session, even without "כרמן".
// NOTE: bare "תודה"/"thanks" are deliberately NOT here — a plain thank-you is
// usually mid-conversation politeness, and closing on it dropped the user's very
// next request (e.g. "תודה כרמן" then "בדיקת דופק" → request lost). Only explicit
// closers ("סיימנו", "די", "ביי", "stop"…) end the session.
const END_KEYWORD_VARIANTS = [
  "סיימנו",
  "תודה סיימנו",
  "תפסיקי",
  "די כרמן",
  "די תודה",
  "די",
  "עצרי",
  "עצרי כרמן",
  "מספיק",
  "מספיק כרמן",
  "ביי כרמן",
  "ביי",
  "להתראות כרמן",
  "להתראות",
  "stop",
  "stop carmen",
  "end",
  "bye carmen",
  "bye",
];

// Short "thanks/acknowledgement" messages that should NOT trigger an AI reply
// inside an active session, but also must NOT close it (prevents
// Carmen→thanks→Carmen loops while keeping the session open for the next request).
const ACK_VARIANTS = [
  "תודה",
  "תודה כרמן",
  "thanks",
  "thank you",
  "thanks carmen",
  "מעולה",
  "מעולה תודה",
  "סבבה",
  "סבבה תודה",
  "אוקיי",
  "אוקי",
  "ok",
  "okay",
  "great",
  "cool",
  "👍",
  "🙏",
  // Carmen's own minimal acks — if mirrored back as inbound, never reply
  "כן",
  "כן.",
  "כאן",
  "כאן.",
  "אני כאן",
  "אני כאן.",
  "נראה מצוין",
  "נראה מצויין",
  "הבנתי",
  "הבנתי.",
  "יאללה",
  "בסדר",
  "בסדר.",
];

function normalize(msg: string): string {
  return (msg || "")
    .trim()
    .toLowerCase()
    .replace(/[.!?,\s]+$/g, "");
}

export function messageRequestsEnd(
  msg: string,
  configuredEndKeyword?: string | null,
): boolean {
  const m = normalize(msg);
  if (!m) {
    return false;
  }
  if (configuredEndKeyword && m.includes(configuredEndKeyword.toLowerCase())) {
    return true;
  }
  return END_KEYWORD_VARIANTS.some(
    (k) =>
      m === k ||
      m.startsWith(k + " ") ||
      m.endsWith(" " + k) ||
      m.includes(" " + k + " "),
  );
}

export function isShortAck(msg: string): boolean {
  const m = normalize(msg);
  if (!m) {
    return false;
  }
  if (m.length > 20) {
    return false;
  }
  return ACK_VARIANTS.some((k) => m === k || m === k + " כרמן");
}
