import type { CreativeVisualStyleId } from "../visualStyles.ts";
import { GRAPHIC_PALETTES } from "./palettes-graphic.ts";
import { IMAGERY_PALETTES } from "./palettes-imagery.ts";

/** The colours of a designed creative's layers. */
export interface Palette {
  headline: string;
  extrude: string;
  body: string;
  pill: string;
  pillText: string;
  cta: string;
  ctaText: string;
  band: string;
}

/** The relative luminance of a #rrggbb colour, 0 (black) to 1 (white). */
export function hexLuma(hex: string) {
  const value = hex.replace("#", "");
  if (value.length < 6) {
    return 0.5;
  }
  const r = Number.parseInt(value.slice(0, 2), 16) / 255;
  const g = Number.parseInt(value.slice(2, 4), 16) / 255;
  const b = Number.parseInt(value.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Black or white text, whichever reads on the colour. */
function inkOn(hex: string) {
  return hexLuma(hex) > 0.55 ? "#111111" : "#ffffff";
}

/** The value as #rrggbb, or undefined when it is not a 6-digit hex colour. */
function normalizeHex(value: string) {
  const hex = value.trim();
  const raw = hex.startsWith("#") ? hex : `#${hex}`;
  return /^#[0-9a-f]{6}$/i.test(raw) ? raw : undefined;
}

/** The base palette recoloured from the brand colours (dark, light and accent), or the base when there are none. */
export function applyBrandPalette(
  base: Palette,
  colors?: Array<string>,
): Palette {
  const cleaned = (colors ?? [])
    .map(normalizeHex)
    .filter((item): item is string => !!item);
  if (cleaned.length === 0) {
    return base;
  }
  const sorted = [...cleaned].sort(
    (left, right) => hexLuma(left) - hexLuma(right),
  );
  const dark = sorted[0];
  const light = sorted[sorted.length - 1];
  const accent =
    cleaned.find((item) => item !== dark && item !== light) ??
    cleaned[1] ??
    cleaned[0];
  return {
    headline: hexLuma(dark) < 0.35 ? light : dark,
    extrude: dark,
    body: hexLuma(dark) < 0.35 ? light : dark,
    pill: accent,
    pillText: inkOn(accent),
    cta: accent,
    ctaText: inkOn(accent),
    band: `${dark}e6`,
  };
}

/** Each visual style's palette. */
export const PALETTES: Record<CreativeVisualStyleId, Palette> = {
  ...GRAPHIC_PALETTES,
  ...IMAGERY_PALETTES,
};
