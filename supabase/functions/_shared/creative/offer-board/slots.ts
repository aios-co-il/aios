import type { CreativeLayer } from "../types.ts";

/** Bannerbear/Polotno-style named slots for the Promo lead-gen board. */
export const OFFER_BOARD_SLOTS = {
  typeField: { x: 0, y: 0, width: 46, height: 64 },
  split: { x: 45.4, y: 0, width: 1.2, height: 64 },
  headline: { x: 4, y: 13, width: 40, height: 20 },
  sub: { x: 4, y: 34, width: 40, height: 8 },
  bullet: { x: 4, y: 43.5, width: 40, height: 5.4 },
  footer: { x: 0, y: 64, width: 100, height: 36 },
  footerTitle: { x: 8, y: 65.6, width: 84, height: 4.6 },
  icon: { y: 71.2, width: 8, height: 8, gutter: 24 },
  iconLabel: { y: 80, width: 22, height: 5.2 },
  ctaFill: { x: 22, y: 87.2, width: 56, height: 8.2 },
  logo: { x: 4, y: 3.2, width: 20, height: 8 },
} as const;

export interface OfferPalette {
  headline: string;
  body: string;
  pill: string;
  pillText: string;
  cta: string;
  ctaText: string;
  band: string;
  extrude: string;
}

/** A layer of the board with a fresh id. */
export function offerLayer(partial: Omit<CreativeLayer, "id">): CreativeLayer {
  return {
    id: crypto.randomUUID(),
    ...partial,
  };
}
