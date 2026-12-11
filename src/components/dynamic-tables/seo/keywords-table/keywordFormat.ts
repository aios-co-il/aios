/** A whole number as-is, otherwise rounded to `digits` with trailing zeros dropped. */
export function formatDecimal(n: number, digits = 1): string {
  if (Number.isInteger(n)) {
    return String(n);
  }
  return Number(n.toFixed(digits)).toString();
}

/** The path of a URL, or the text itself when it is not a valid URL. */
export function safePathname(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
}
