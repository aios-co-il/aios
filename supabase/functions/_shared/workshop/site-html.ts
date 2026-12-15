/** Reading a page's HTML without a parser: text, attributes and absolute links. */

/** The named HTML entities a page text commonly uses. */
const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** The text with numeric and common named HTML entities decoded. */
export function decodeEntities(value: string) {
  return value
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(Number.parseInt(n, 16)),
    )
    .replace(
      /&([a-z]+);/gi,
      (match, name) => ENTITIES[name.toLowerCase()] ?? match,
    );
}

/** The visible text of an HTML fragment, on one line. */
export function textOf(html: string) {
  return decodeEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

/** The HTML without scripts, noscript blocks and comments. */
export function withoutNoise(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

/** The decoded value of the tag's attribute, or an empty string. */
export function attr(tag: string, name: string) {
  const match = tag.match(
    new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match ? decodeEntities(match[2] ?? match[3] ?? match[4] ?? "") : "";
}

/** The link as an absolute http(s) URL against the page, or null. */
export function absolute(value: string, base: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /^(data|javascript|blob|mailto|tel):/i.test(trimmed)) {
    return null;
  }
  try {
    const url = new URL(trimmed, base);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** The values without repeats, in first-seen order. */
export function unique<T>(values: Array<T>) {
  return [...new Set(values)];
}
