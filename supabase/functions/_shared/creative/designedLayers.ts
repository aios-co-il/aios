import type { CreativeFormat, CreativeLayer } from "./types.ts";
import { compositionById } from "./compositions.ts";
import type { CompositionId } from "./compositions-catalog.ts";
import type { CreativeVisualStyleId } from "./visualStyles.ts";
import { parseCreativeCopy } from "./designed/copy-parse.ts";
import { ctaLayers } from "./designed/cta-layers.ts";
import { offerCopyLayers } from "./designed/offer-layers.ts";
import { applyBrandPalette, PALETTES } from "./designed/palette.ts";
import { posterLayers } from "./designed/poster-layers.ts";
import {
  displayType,
  flattenLayerText,
  strongestLine,
} from "./designed/poster-text.ts";

/**
 * The designed copy layers of a variation: the headline poster and call to action in the
 * composition's layout and the style's palette (recoloured from the brand colours), or the
 * offer board for the offer composition.
 */
export function buildDesignedCopyLayers({
  copyText,
  format,
  styleId,
  title,
  compositionId,
  brandColors,
}: {
  copyText?: string;
  format: CreativeFormat;
  styleId: CreativeVisualStyleId;
  title?: string;
  logoUrl?: string;
  compositionId?: CompositionId;
  brandColors?: Array<string>;
}): Array<CreativeLayer> {
  const parts = parseCreativeCopy(copyText ?? "", title);
  const poster = strongestLine(copyText ?? "", title);
  if (!poster && !parts.cta) {
    return [];
  }

  const composition = compositionById(compositionId);
  const palette = applyBrandPalette(
    PALETTES[styleId] ?? PALETTES.swiss,
    brandColors,
  );
  const typeface = displayType(styleId);
  const story = format === "9:16" || format === "4:5";

  if (composition.id === "offer") {
    return offerCopyLayers({ copyText, parts, poster, palette, format });
  }

  const layers: Array<CreativeLayer> = poster
    ? posterLayers({ poster, composition, palette, typeface, story })
    : [];

  if (parts.cta && flattenLayerText(parts.cta) !== flattenLayerText(poster)) {
    layers.push(...ctaLayers({ cta: parts.cta, composition, palette }));
  }

  return layers;
}
