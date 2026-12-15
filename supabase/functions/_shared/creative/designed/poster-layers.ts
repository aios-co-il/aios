import type { CompositionLayout } from "../compositions-catalog.ts";
import { withLayerShadow } from "../layerShadow.ts";
import type { CreativeLayer } from "../types.ts";
import { layer } from "./logo-layer.ts";
import { hexLuma, type Palette } from "./palette.ts";
import { posterFontSize, wrapPosterLine } from "./poster-text.ts";

/** The headline's layers: its colour field and accent, the wrapped headline and its bar. */
export function posterLayers({
  poster,
  composition,
  palette,
  typeface,
  story,
}: {
  poster: string;
  composition: CompositionLayout;
  palette: Palette;
  typeface: { fontFamily: string; fontWeight: string };
  story: boolean;
}) {
  const layers: Array<CreativeLayer> = [];
  if (composition.field) {
    layers.push(
      layer({
        type: "shape",
        x: composition.field.x,
        y: composition.field.y,
        width: composition.field.width,
        height: composition.field.height,
        fill: palette.band,
        borderRadius: composition.field.radius,
        rotation: composition.field.rotation,
        boxShadow: composition.field.shadow
          ? "0 22px 48px rgba(15,23,42,0.28)"
          : undefined,
      }),
    );
  }

  if (composition.accent) {
    layers.push(
      layer({
        type: "shape",
        ...composition.accent,
        fill: palette.pill,
        borderRadius: composition.accent.radius,
        rotation: composition.accent.rotation,
      }),
    );
  }

  const lockup = wrapPosterLine(poster, composition.type.width < 40 ? 10 : 14);
  const lines = lockup.split("\n").length;
  const fontSize = posterFontSize(lockup, story);
  layers.push(
    layer({
      type: "text",
      x: composition.type.x,
      y: composition.type.y,
      width: composition.type.width,
      height: composition.type.height,
      text: lockup,
      fontFamily: typeface.fontFamily,
      fontSize,
      fontWeight: typeface.fontWeight,
      color: palette.headline,
      textAlign: composition.type.align,
      letterSpacing: "-0.045em",
      lineHeight: 0.86,
      ...withLayerShadow(
        composition.id === "flush" || !composition.field
          ? {
              shadowStyle: "halo",
              shadowDepth: 4,
              shadowColor:
                hexLuma(palette.headline) < 0.5 ? "#fde7ee" : palette.extrude,
              shadowBlur: 18,
            }
          : {
              shadowStyle: "extrude",
              shadowDepth: lines >= 2 ? 6 : 9,
              shadowColor: palette.extrude,
              shadowBlur: 18,
            },
      ),
    }),
  );
  if (composition.bar && composition.id !== "flush") {
    layers.push(
      layer({
        type: "shape",
        ...composition.bar,
        fill: palette.pill,
        borderRadius: 999,
      }),
    );
  }
  return layers;
}
