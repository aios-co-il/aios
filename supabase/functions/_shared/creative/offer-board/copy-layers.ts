import type { CreativeLayer } from "../types.ts";
import { withLayerShadow } from "../layerShadow.ts";
import { OFFER_BOARD_SLOTS, offerLayer } from "./slots.ts";
import { fitFontSize, wrapLines } from "./text-fit.ts";

/** The white type field: its divider, headline, sub line and checked bullets. */
export function copyLayers({
  headline,
  sub,
  marks,
  accent,
  story,
}: {
  headline?: string;
  sub?: string;
  marks: Array<string>;
  accent: string;
  story: boolean;
}): Array<CreativeLayer> {
  const layers: Array<CreativeLayer> = [
    offerLayer({
      type: "shape",
      role: "type_field",
      ...OFFER_BOARD_SLOTS.typeField,
      fill: "#ffffff",
    }),
    offerLayer({
      type: "shape",
      role: "divider",
      ...OFFER_BOARD_SLOTS.split,
      fill: accent,
    }),
  ];
  if (headline) {
    layers.push(headlineLayer(headline, story));
  }
  if (sub) {
    layers.push(
      offerLayer({
        type: "text",
        role: "sub",
        ...OFFER_BOARD_SLOTS.sub,
        text: wrapLines(sub, 28, 2),
        fontFamily: "Heebo",
        fontSize: fitFontSize(sub, OFFER_BOARD_SLOTS.sub.width, 15, 12),
        fontWeight: "600",
        color: "#374151",
        textAlign: "right",
        lineHeight: 1.2,
      }),
    );
  }
  marks.forEach((item, index) => {
    layers.push(...markLayers(item, index, accent));
  });
  return layers;
}

function headlineLayer(headline: string, story: boolean): CreativeLayer {
  const wrapped = wrapLines(headline, story ? 14 : 16, 3);
  return offerLayer({
    type: "text",
    role: "headline",
    ...OFFER_BOARD_SLOTS.headline,
    text: wrapped,
    fontFamily: "Heebo",
    fontSize: fitFontSize(
      wrapped,
      OFFER_BOARD_SLOTS.headline.width,
      story ? 36 : 32,
      18,
    ),
    fontWeight: "900",
    color: "#111111",
    textAlign: "right",
    letterSpacing: "-0.035em",
    lineHeight: 1.05,
    ...withLayerShadow({ shadowStyle: "none" }),
  });
}

function markLayers(
  item: string,
  index: number,
  accent: string,
): Array<CreativeLayer> {
  const y = OFFER_BOARD_SLOTS.bullet.y + index * 6.2;
  return [
    offerLayer({
      type: "shape",
      role: "icon",
      icon: "badge-check",
      x: 38.6,
      y: y + 0.5,
      width: 3.4,
      height: 3.4,
      fill: accent,
      color: "#ffffff",
      borderRadius: 999,
    }),
    offerLayer({
      type: "text",
      role: "bullet",
      x: 4,
      y,
      width: 33.8,
      height: 5.4,
      text: item,
      fontFamily: "Heebo",
      fontSize: 13,
      fontWeight: "600",
      color: "#111111",
      textAlign: "right",
      lineHeight: 1.15,
    }),
  ];
}
