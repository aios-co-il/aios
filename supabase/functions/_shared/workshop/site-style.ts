import { unique } from "./site-html.ts";

/** The red, green and blue of a 6-digit hex colour (without #). */
function hexToRgb(hex: string): [number, number, number] {
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

/** A color worth naming: greys, black and white are the page's neutrals, not its brand. */
function isChromatic(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max - min >= 28 && max >= 40;
}

/** The brand colors in a stretch of CSS or markup, most used first. */
export function colorsFrom(text: string, limit = 6): Array<string> {
  const counts = new Map<string, number>();
  for (const match of text.matchAll(
    /#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/gi,
  )) {
    let hex = match[1].toLowerCase();
    if (hex.length === 3) {
      hex = hex
        .split("")
        .map((c) => c + c)
        .join("");
    }
    hex = hex.slice(0, 6);
    if (!isChromatic(hex)) {
      continue;
    }
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  for (const match of text.matchAll(
    /rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})/gi,
  )) {
    const parts = [match[1], match[2], match[3]].map((n) =>
      Math.min(255, Number(n)),
    );
    const hex = parts.map((n) => n.toString(16).padStart(2, "0")).join("");
    if (!isChromatic(hex)) {
      continue;
    }
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([hex]) => `#${hex}`);
}

/** Font names every page lists as fallbacks, never a brand font. */
const GENERIC_FONTS = new Set([
  "inherit",
  "initial",
  "unset",
  "sans-serif",
  "serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "-apple-system",
  "blinkmacsystemfont",
  "arial",
  "helvetica",
  "helvetica neue",
  "times new roman",
  "segoe ui",
  "roboto",
  "tahoma",
  "verdana",
  "georgia",
  "courier new",
]);

/** The fonts a page names, skipping the system fallbacks every page lists. */
export function fontsFrom(text: string, limit = 4): Array<string> {
  const found: Array<string> = [];
  for (const match of text.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    for (const part of match[1].split(",")) {
      const name = part
        .replace(/!important/i, "")
        .replace(/["']/g, "")
        .trim();
      if (!name || name.startsWith("var(") || name.length > 40) {
        continue;
      }
      if (GENERIC_FONTS.has(name.toLowerCase())) {
        continue;
      }
      found.push(name);
    }
  }
  for (const match of text.matchAll(
    /fonts\.googleapis\.com\/css2?\?([^"'\s)>]+)/gi,
  )) {
    for (const family of match[1].matchAll(/family=([^&:;]+)/g)) {
      found.push(decodeURIComponent(family[1].replace(/\+/g, " ")));
    }
  }
  return unique(found).slice(0, limit);
}
