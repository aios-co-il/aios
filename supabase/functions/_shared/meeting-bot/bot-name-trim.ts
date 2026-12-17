const COMBINING_MARK = /\p{M}/u;
const HIGH_SURROGATE = /^[\uD800-\uDBFF]$/;

type GraphemeSegmenter = {
  segment: (input: string) => Iterable<{ segment: string }>;
};

let graphemeSegmenter: GraphemeSegmenter | undefined;

/** Clears cached segmenter so tests can stub `Intl.Segmenter`. */
export function resetMeetingBotGraphemeSegmenterForTests(): void {
  graphemeSegmenter = undefined;
}

function graphemeSegmenterForHebrew(): GraphemeSegmenter {
  const intl = Intl as typeof Intl & {
    Segmenter?: new (
      locales: string,
      options: { granularity: "grapheme" },
    ) => GraphemeSegmenter;
  };
  if (intl.Segmenter) {
    return new intl.Segmenter("he", { granularity: "grapheme" });
  }
  return {
    segment: (input: string) => [...input].map((segment) => ({ segment })),
  };
}

/** True when the string has no unpaired UTF-16 surrogates. */
export function meetingBotNameIsWellFormed(text: string): boolean {
  const wellFormed = (
    String.prototype as { isWellFormed?: (this: string) => boolean }
  ).isWellFormed;
  if (typeof wellFormed === "function") {
    return wellFormed.call(text);
  }
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = text.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) {
        return false;
      }
      i++;
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      return false;
    }
  }
  return true;
}

/** Drops a trailing unpaired UTF-16 surrogate after a boundary trim. */
export function ensureWellFormedBotNamePart(text: string): string {
  if (meetingBotNameIsWellFormed(text)) {
    return text;
  }
  let out = text;
  while (out.length > 0 && HIGH_SURROGATE.test(out[out.length - 1] ?? "")) {
    out = out.slice(0, -1);
  }
  if (
    out.length > 0 &&
    out.charCodeAt(0) >= 0xdc00 &&
    out.charCodeAt(0) <= 0xdfff
  ) {
    out = out.slice(1);
  }
  return out;
}

/** Keeps whole grapheme clusters while `result.length` stays within maxCodeUnits. */
function trimToUtf16GraphemeClusters(
  text: string,
  maxCodeUnits: number,
): string {
  if (maxCodeUnits <= 0) {
    return "";
  }
  graphemeSegmenter ??= graphemeSegmenterForHebrew();
  let result = "";
  for (const part of graphemeSegmenter.segment(text)) {
    const next = result + part.segment;
    if (next.length > maxCodeUnits) {
      break;
    }
    result = next;
  }
  return ensureWellFormedBotNamePart(result);
}

function stripExcessCombiningMarks(text: string, maxCodeUnits: number): string {
  let units = text;
  while (units.length > maxCodeUnits && units.length > 0) {
    const code = units.codePointAt(units.length - 1);
    if (code === undefined) {
      break;
    }
    const tailLen = code > 0xffff ? 2 : 1;
    const last = units.slice(units.length - tailLen);
    if (COMBINING_MARK.test(last)) {
      units = units.slice(0, units.length - tailLen);
      continue;
    }
    break;
  }
  if (units.length > maxCodeUnits) {
    units = trimToUtf16GraphemeClusters(units, maxCodeUnits);
  }
  return ensureWellFormedBotNamePart(units);
}

/** Truncates a label to fit Recall's UTF-16 budget without splitting graphemes. */
export function trimMeetingBotAssistantLabel(
  label: string,
  maxCodeUnits: number,
): string {
  let trimmed = trimToUtf16GraphemeClusters(label, maxCodeUnits);
  trimmed = stripExcessCombiningMarks(trimmed, maxCodeUnits);
  if (trimmed.length > maxCodeUnits) {
    trimmed = trimToUtf16GraphemeClusters(trimmed, maxCodeUnits);
  }
  return trimmed;
}
