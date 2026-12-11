// A message ends the session only when it is a closer on its own: one of these
// words, optionally with "כרמן" or "תודה" around it ("די תודה", "ביי כרמן").
// A sentence that merely mentions one ("אל תגידי סיימנו כרמן, תגידי זהו",
// "זה די טוב") is a request and gets an answer.
// NOTE: bare "תודה"/"thanks" are deliberately NOT closers — a plain thank-you is
// usually mid-conversation politeness, and closing on it dropped the user's very
// next request (e.g. "תודה כרמן" then "בדיקת דופק" → request lost).
const END_WORDS = new Set([
  "סיימנו",
  "זהו",
  "תפסיקי",
  "די",
  "עצרי",
  "מספיק",
  "ביי",
  "להתראות",
  "stop",
  "end",
  "bye",
]);

// Words that may sit around a closer without making it a request.
const CLOSER_FILLERS = new Set([
  "כרמן",
  "תודה",
  "רבה",
  "carmen",
  "thanks",
  "thank",
  "you",
]);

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
  const core = closerCore(msg);
  if (!core) {
    return false;
  }
  const configuredCore = closerCore(configuredEndKeyword ?? "");
  return (
    END_WORDS.has(core) || (configuredCore !== "" && core === configuredCore)
  );
}

/** The message without punctuation and the filler words a closer may carry. */
function closerCore(msg: string): string {
  return normalize(msg)
    .replace(/[.!?,;:]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !CLOSER_FILLERS.has(word))
    .join(" ");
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
