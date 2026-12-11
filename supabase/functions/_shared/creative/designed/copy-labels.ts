/** The parts of ad copy: headline, offer, body and call to action. */
export interface CopyParts {
  headline?: string;
  offer?: string;
  body?: string;
  cta?: string;
}

/** The line without Markdown marks, bullets and surrounding quotes. */
export function cleanLine(line: string) {
  return line
    .replace(/^#+\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/^[-*]\s*/, "")
    .replace(/^["״']+|["״']+$/g, "")
    .trim();
}

/** Copy labels (Hebrew and English) and the part each one names; "skip" drops the line. */
const LABEL_KEYS: Record<string, keyof CopyParts | "skip"> = {
  כותרת: "headline",
  "כותרת ראשית": "headline",
  headline: "headline",
  title: "headline",
  הצעה: "offer",
  "הצעת ערך": "offer",
  offer: "offer",
  גוף: "body",
  "גוף הפרסומת": "body",
  body: "body",
  cta: "cta",
  "קריאה לפעולה": "cta",
  "קריאת פעולה": "cta",
  רציונל: "skip",
  rationale: "skip",
  reference: "skip",
  רפרנס: "skip",
};

/** A label normalized for lookup: single spaces, trimmed, lowercase. */
function normalizeKey(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/** The part and value of a "label: value" line, or null when it has no known label. */
export function labeledField(
  line: string,
): { key: keyof CopyParts | "skip"; value: string } | null {
  const match = cleanLine(line).match(/^(.{2,24}?)\s*[:：]\s*(.*)$/);
  if (!match) {
    return null;
  }
  const key = LABEL_KEYS[normalizeKey(match[1])];
  if (!key) {
    return null;
  }
  return { key, value: match[2].trim() };
}
