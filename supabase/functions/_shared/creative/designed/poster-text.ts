import type { CreativeVisualStyleId } from "../visualStyles.ts";
import { cleanLine } from "./copy-labels.ts";
import { clip, isInternalCopyLine, parseCreativeCopy } from "./copy-parse.ts";

/** Styles whose headline uses the fat display face (Suez One) instead of Heebo Black. */
const FAT_DISPLAY_STYLES = new Set<CreativeVisualStyleId>([
  "adaptive",
  "industrial",
  "kinetic",
  "cinematic",
  "collage",
  "organic",
  "mediterranean",
  "popart",
  "comic",
  "render3d",
  "editorial",
  "photoreal",
  "ugc",
]);

/** The headline typeface for the style. */
export function displayType(styleId: CreativeVisualStyleId) {
  return FAT_DISPLAY_STYLES.has(styleId)
    ? { fontFamily: "Suez One", fontWeight: "400" }
    : { fontFamily: "Heebo", fontWeight: "900" };
}

/** Words that make a weak headline on their own. */
const WEAK_ALONE = new Set([
  "המתחרים",
  "הצעה",
  "מבצע",
  "אנחנו",
  "לקוחות",
  "שירות",
  "מוצר",
  "קמפיין",
  "כותרת",
]);

/** Words that make a line punchier. */
const PUNCH_WORDS =
  /עכשיו|רק |טסים|בואו|תפסיקו|תחילו|הזדמנות|מחיר|לילה|חינם|בלעדי|מטורף|הוגן|סוף סוף|בלי /;

/** The copy split into clean sentences, without internal labels. */
function splitSentences(value: string): Array<string> {
  return value
    .split(/(?<=[.!?…])\s+|(?<=[。])/)
    .map(cleanLine)
    .filter((line) => line && !isInternalCopyLine(line));
}

/** How strong a line is as a poster headline: short, punchy and not a weak word alone. */
function punchScore(value: string): number {
  const text = cleanLine(value);
  if (!text || isInternalCopyLine(text)) {
    return -100;
  }
  const length = text.length;
  let score = 16;
  if (length >= 8 && length <= 28) {
    score += 32;
  } else if (length >= 6 && length <= 36) {
    score += 20;
  } else if (length <= 4) {
    score -= 28;
  } else if (length > 42) {
    score -= 18;
  }
  if (/\d/.test(text) || /[₪$€%]/.test(text)) {
    score += 24;
  }
  if (/[!?]/.test(text)) {
    score += 6;
  }
  if (PUNCH_WORDS.test(text)) {
    score += 16;
  }
  if (WEAK_ALONE.has(text)) {
    score -= 42;
  }
  if (text.split(/\s+/).length === 1 && length < 8) {
    score -= 22;
  }
  return score;
}

/** Breaks the headline into balanced lines of about maxPerLine characters. */
export function wrapPosterLine(text: string, maxPerLine = 14): string {
  if (text.length <= maxPerLine) {
    return text;
  }
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 2) {
    return text;
  }
  let best = 1;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (let index = 1; index < words.length; index += 1) {
    const left = words.slice(0, index).join(" ");
    const right = words.slice(index).join(" ");
    const diff = Math.abs(left.length - right.length);
    if (
      left.length <= maxPerLine + 6 &&
      right.length <= maxPerLine + 8 &&
      diff < bestDiff
    ) {
      bestDiff = diff;
      best = index;
    }
  }
  return `${words.slice(0, best).join(" ")}\n${words.slice(best).join(" ")}`;
}

/** The strongest line of the copy for the poster headline: the labeled headline, else the punchiest sentence. */
export function strongestLine(
  copyText: string,
  fallbackTitle?: string,
): string | undefined {
  const parts = parseCreativeCopy(copyText, fallbackTitle);
  const candidates = [parts.headline, parts.offer, parts.body]
    .filter((item): item is string => !!item)
    .flatMap(splitSentences);
  if (candidates.length === 0) {
    return undefined;
  }
  const ranked = [...candidates].sort(
    (left, right) => punchScore(right) - punchScore(left),
  );
  return clip(ranked[0], 40);
}

/** The headline font size, by its longest line and line count, larger on story formats. */
export function posterFontSize(text: string, story: boolean) {
  const longest = Math.max(...text.split("\n").map((line) => line.length), 1);
  if (longest <= 6) {
    return story ? 76 : 66;
  }
  if (longest <= 10) {
    return story ? 60 : 52;
  }
  if (longest <= 16) {
    return story ? 46 : 40;
  }
  if (longest <= 22) {
    return story ? 36 : 32;
  }
  return story ? 30 : 28;
}

/** The text on one line, lowercased, for comparing two layers' text. */
export function flattenLayerText(value?: string) {
  return (value ?? "").replace(/\n/g, " ").replace(/\s+/g, " ").trim();
}
