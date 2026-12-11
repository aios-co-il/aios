import { cleanLine, labeledField, type CopyParts } from "./copy-labels.ts";

/** Whether the line is a label, a variation number or a framework name rather than copy. */
export function isInternalCopyLine(line: string): boolean {
  const cleaned = cleanLine(line);
  if (!cleaned) {
    return true;
  }
  if (
    /^(כותרת|כותרת ראשית|הצעה|הצעת ערך|גוף|גוף הפרסומת|cta|קריאה לפעולה|קריאת פעולה|רציונל|rationale|רפרנס|reference|headline|title|offer|body)\s*:?\s*$/i.test(
      cleaned,
    )
  ) {
    return true;
  }
  if (/^וריאציה\s*\d+/i.test(cleaned) || /^variation\s*\d+/i.test(cleaned)) {
    return true;
  }
  if (/\b(AIDA|PAS|BAB|4Ps|4PS)\b/.test(cleaned) && /[—–-]/.test(cleaned)) {
    return true;
  }
  if (/^(AIDA|PAS|BAB|4Ps|4PS)$/i.test(cleaned)) {
    return true;
  }
  return false;
}

/** The value cut at a word boundary to max characters, or undefined when it is internal. */
export function clip(value: string | undefined, max: number) {
  if (!value) {
    return undefined;
  }
  const next = value.trim();
  if (!next || isInternalCopyLine(next)) {
    return undefined;
  }
  return next.slice(0, max);
}

/** Splits ad copy into headline, offer, body and call to action, by labels first and then by order. */
export function parseCreativeCopy(
  copyText: string,
  fallbackTitle?: string,
): CopyParts {
  const parts: CopyParts = {};
  let pending: keyof CopyParts | "skip" | null = null;
  const source = typeof copyText === "string" ? copyText : "";

  for (const raw of source.split("\n")) {
    const line = cleanLine(raw);
    if (!line) {
      continue;
    }

    const labeled = labeledField(line);
    if (labeled) {
      if (labeled.key === "skip") {
        pending = null;
        continue;
      }
      if (labeled.value && !isInternalCopyLine(labeled.value)) {
        parts[labeled.key] ??= labeled.value;
        pending = null;
      } else {
        pending = labeled.key;
      }
      continue;
    }

    if (isInternalCopyLine(line)) {
      continue;
    }

    if (pending && pending !== "skip") {
      parts[pending] ??= line;
      pending = null;
      continue;
    }
  }

  if (!parts.headline) {
    const firstReal = source
      .split("\n")
      .map(cleanLine)
      .find((line) => line && !isInternalCopyLine(line) && !labeledField(line));
    if (firstReal) {
      parts.headline = firstReal;
    }
  }

  const fallback = fallbackTitle?.trim();
  if (!parts.headline && fallback && !isInternalCopyLine(fallback)) {
    parts.headline = fallback;
  }

  if (parts.offer && parts.offer === parts.headline) {
    delete parts.offer;
  }
  if (
    parts.body &&
    (parts.body === parts.headline || parts.body === parts.offer)
  ) {
    delete parts.body;
  }
  if (
    parts.cta &&
    (parts.cta === parts.headline || parts.cta === parts.offer)
  ) {
    delete parts.cta;
  }

  return {
    headline: clip(parts.headline, 48),
    offer: clip(parts.offer, 42),
    body: clip(parts.body, 80),
    cta: clip(parts.cta, 48),
  };
}
