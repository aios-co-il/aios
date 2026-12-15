// Hebrew-safe boundary (JS \b is ASCII-only and breaks on Hebrew).
export const HB = String.raw`(?:^|[\s,.:;!?()[\]{}"'׳״،؛؟-])`;

export const HE = String.raw`(?=$|[\s,.:;!?()[\]{}"'׳״،؛؟-])`;

// Escapes a typed keyword for use inside a regular expression.
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Reads each call word, matched literally as a whole word, as Carmen's name.
export function asCarmenName(
  content: string,
  callWords: Array<string>,
): string {
  // Longer names first, so "AIOS Pro" is read before "AIOS" can split it.
  const longestFirst = [...callWords].sort(
    (a, b) => b.trim().length - a.trim().length,
  );
  return longestFirst.reduce((text, word) => {
    const literal = escapeRegExp(word.trim());
    return literal
      ? text.replace(new RegExp(`(${HB})${literal}${HE}`, "giu"), "$1כרמן")
      : text;
  }, content);
}
