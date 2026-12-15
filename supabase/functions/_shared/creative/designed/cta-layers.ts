import type { CompositionLayout } from "../compositions-catalog.ts";
import { withLayerShadow } from "../layerShadow.ts";
import type { CreativeLayer } from "../types.ts";
import { layer } from "./logo-layer.ts";
import type { Palette } from "./palette.ts";

/** The call to action: a pill when the composition has one, and its text. */
export function ctaLayers({
  cta,
  composition,
  palette,
}: {
  cta: string;
  composition: CompositionLayout;
  palette: Palette;
}) {
  const layers: Array<CreativeLayer> = [];
  const longCta = cta.length > 22;
  if (composition.cta.pill) {
    layers.push(
      layer({
        type: "shape",
        x: composition.cta.x,
        y: composition.cta.y,
        width: composition.cta.width,
        height: composition.cta.height,
        fill: palette.cta,
        borderRadius: 999,
        boxShadow: "0 14px 30px rgba(15,23,42,0.28)",
      }),
    );
  }
  layers.push(
    layer({
      type: "text",
      x: composition.cta.x,
      y: composition.cta.y + (composition.cta.pill ? 1.2 : 0),
      width: composition.cta.width,
      height: longCta ? 7 : 5.6,
      text: cta,
      fontFamily: "Heebo",
      fontSize: longCta ? 14 : 16,
      fontWeight: "800",
      color: composition.cta.pill ? palette.ctaText : palette.headline,
      textAlign: composition.type.align === "center" ? "center" : "right",
      letterSpacing: "-0.02em",
      ...withLayerShadow({
        shadowStyle: composition.cta.pill ? "none" : "soft",
        shadowDepth: 4,
        shadowColor: palette.extrude,
        shadowBlur: 10,
      }),
    }),
  );
  return layers;
}
