/** Fitting the offer board's text to its slots: font size, wrapped lines and the CTA. */

/** Character-per-line fit used by Canva-class editors before measureText. */
export function fitFontSize(
  text: string,
  boxWidthPct: number,
  maxPx: number,
  minPx: number,
): number {
  const longest = Math.max(...text.split("\n").map((line) => line.length), 1);
  const pxPerChar = ((boxWidthPct / 100) * 1080) / longest;
  return Math.round(Math.min(maxPx, Math.max(minPx, pxPerChar * 0.9)));
}

export function wrapLines(
  text: string,
  maxChars: number,
  maxLines = 3,
): string {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: Array<string> = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) {
        const rest = [current, ...words.slice(words.indexOf(word) + 1)].join(
          " ",
        );
        lines.push(
          rest.length > maxChars ? `${rest.slice(0, maxChars - 1)}…` : rest,
        );
        return lines.slice(0, maxLines).join("\n");
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines).join("\n");
}

export function fitCta(text: string, max = 26): string {
  const value = text.replace(/\s+/g, " ").trim();
  if (value.length <= max) {
    return value;
  }
  const cut = value.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 10 ? cut.slice(0, space) : cut).trim()}…`;
}
