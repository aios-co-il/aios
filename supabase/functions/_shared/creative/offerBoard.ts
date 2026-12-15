import type { CreativeFormat, CreativeLayer } from "./types.ts";
import { withLayerShadow } from "./layerShadow.ts";
import { copyLayers } from "./offer-board/copy-layers.ts";
import { footerLayers } from "./offer-board/footer-layers.ts";
import { footerModules } from "./offer-board/modules.ts";
import {
  OFFER_BOARD_SLOTS,
  type OfferPalette,
  offerLayer,
} from "./offer-board/slots.ts";
import { fitCta, fitFontSize } from "./offer-board/text-fit.ts";

/** The Promo lead-gen board: type field, footer band and CTA pill, in paint order. */
export function buildOfferBoardLayers({
  headline,
  sub,
  bullets,
  cta,
  footerTitle,
  palette,
  format,
}: {
  headline?: string;
  sub?: string;
  bullets?: Array<string>;
  cta?: string;
  footerTitle?: string;
  palette: OfferPalette;
  logoUrl?: string;
  format: CreativeFormat;
}): Array<CreativeLayer> {
  const story = format === "9:16" || format === "4:5";
  const marks = (bullets ?? []).filter(Boolean).slice(0, 3);
  const modules = footerModules(bullets);
  const accent = palette.cta || "#dc2626";
  const compactFooter = modules.length === 0;
  const footer = compactFooter
    ? { x: 0, y: 86, width: 100, height: 14 }
    : OFFER_BOARD_SLOTS.footer;
  const ctaFill = compactFooter
    ? { x: 22, y: 88.2, width: 56, height: 8.2 }
    : OFFER_BOARD_SLOTS.ctaFill;
  return [
    ...copyLayers({ headline, sub, marks, accent, story }),
    ...footerLayers({ footer, footerTitle, modules, accent }),
    ...ctaLayers(cta, ctaFill, accent, palette.ctaText),
  ];
}

function ctaLayers(
  cta: string | undefined,
  ctaFill: { x: number; y: number; width: number; height: number },
  accent: string,
  ctaTextColor: string,
): Array<CreativeLayer> {
  const ctaText = fitCta(cta || "השאירו פרטים");
  return [
    offerLayer({
      type: "shape",
      role: "cta_fill",
      ...ctaFill,
      fill: accent,
      borderRadius: 999,
      boxShadow: "0 10px 24px rgba(0,0,0,0.28)",
    }),
    offerLayer({
      type: "text",
      role: "cta",
      x: ctaFill.x,
      y: ctaFill.y + 1.4,
      width: ctaFill.width,
      height: 5.4,
      text: ctaText,
      fontFamily: "Heebo",
      fontSize: fitFontSize(ctaText, ctaFill.width, 15, 12),
      fontWeight: "800",
      color: ctaTextColor || "#ffffff",
      textAlign: "center",
      ...withLayerShadow({ shadowStyle: "none" }),
    }),
  ];
}
