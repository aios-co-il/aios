import type { CreativeLayer } from "../types.ts";
import type { OfferIconName } from "./modules.ts";
import { OFFER_BOARD_SLOTS, offerLayer } from "./slots.ts";

/** The dark footer band: its title and the icon modules, when there are any. */
export function footerLayers({
  footer,
  footerTitle,
  modules,
  accent,
}: {
  footer: { x: number; y: number; width: number; height: number };
  footerTitle?: string;
  modules: Array<{ icon: OfferIconName; label: string }>;
  accent: string;
}): Array<CreativeLayer> {
  const layers: Array<CreativeLayer> = [
    offerLayer({
      type: "shape",
      role: "footer",
      ...footer,
      fill: "#111111",
    }),
  ];
  if (modules.length > 0) {
    layers.push(
      offerLayer({
        type: "text",
        role: "sub",
        ...OFFER_BOARD_SLOTS.footerTitle,
        text: footerTitle || "מה מקבלים איתנו?",
        fontFamily: "Heebo",
        fontSize: 13,
        fontWeight: "700",
        color: "#ffffff",
        textAlign: "center",
      }),
    );
  }
  modules.forEach((mod, index) => {
    layers.push(...moduleLayers(mod, iconX(index, modules.length), accent));
  });
  return layers;
}

function iconX(index: number, count: number): number {
  const slot = OFFER_BOARD_SLOTS.icon;
  const start = (100 - slot.gutter * (count - 1) - slot.width) / 2;
  return start + index * slot.gutter;
}

function moduleLayers(
  mod: { icon: OfferIconName; label: string },
  x: number,
  accent: string,
): Array<CreativeLayer> {
  const { icon, iconLabel } = OFFER_BOARD_SLOTS;
  return [
    offerLayer({
      type: "shape",
      role: "icon",
      icon: mod.icon,
      x,
      y: icon.y,
      width: icon.width,
      height: icon.height,
      fill: "transparent",
      color: accent,
      borderRadius: 999,
    }),
    offerLayer({
      type: "text",
      role: "icon_label",
      x: x - (iconLabel.width - icon.width) / 2,
      y: iconLabel.y,
      width: iconLabel.width,
      height: iconLabel.height,
      text: mod.label,
      fontFamily: "Heebo",
      fontSize: 11,
      fontWeight: "600",
      color: "#ffffff",
      textAlign: "center",
      lineHeight: 1.15,
    }),
  ];
}
