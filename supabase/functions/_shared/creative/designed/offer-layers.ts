import { buildOfferBoardLayers } from "../offerBoard.ts";
import { parseOfferBullets } from "../offer-board/modules.ts";
import type { CreativeFormat } from "../types.ts";
import type { CopyParts } from "./copy-labels.ts";
import type { Palette } from "./palette.ts";

/** The offer composition: a board with the headline, the offer, up to three bullets and the CTA. */
export function offerCopyLayers({
  copyText,
  parts,
  poster,
  palette,
  format,
}: {
  copyText?: string;
  parts: CopyParts;
  poster?: string;
  palette: Palette;
  format: CreativeFormat;
}) {
  const bullets = parseOfferBullets(copyText ?? "");
  const extra =
    bullets.length > 0
      ? bullets
      : [parts.body, parts.offer].filter(
          (item): item is string => !!item && item !== parts.headline,
        );
  return buildOfferBoardLayers({
    headline: parts.headline || poster,
    sub:
      parts.offer && parts.offer !== parts.headline ? parts.offer : undefined,
    bullets: extra.slice(0, 3),
    cta: parts.cta,
    footerTitle: "מה מקבלים איתנו?",
    palette,
    format,
  });
}
