import type { CreativeLayer } from "../types";
import { CREATIVE_SHAPES } from "../shapeLibrary";

/** A blank RTL text layer in the middle of the canvas. */
export function newTextLayer(): CreativeLayer {
  return {
    id: crypto.randomUUID(),
    type: "text",
    x: 12,
    y: 40,
    width: 76,
    height: 14,
    text: "טקסט חדש",
    fontFamily: "Rubik",
    fontSize: 24,
    fontWeight: "600",
    color: "#ffffff",
    textAlign: "right",
  };
}

/** A round icon layer from the offer icon library. */
export function newIconLayer(icon: string, color: string): CreativeLayer {
  return {
    id: crypto.randomUUID(),
    type: "shape",
    role: "icon",
    icon,
    x: 42,
    y: 42,
    width: 10,
    height: 10,
    fill: "transparent",
    color,
    borderRadius: 999,
  };
}

/** A shape layer from the shape library, centred; presets without a fill take the colour. */
export function newShapeLayer(shapeId: string, color: string): CreativeLayer {
  const preset =
    CREATIVE_SHAPES.find((item) => item.id === shapeId) ?? CREATIVE_SHAPES[0];
  return {
    id: crypto.randomUUID(),
    type: "shape",
    x: Math.max(4, 50 - preset.width / 2),
    y: Math.max(4, 42 - preset.height / 2),
    width: preset.width,
    height: preset.height,
    fill: "fill" in preset ? preset.fill : color,
    borderRadius: preset.borderRadius,
    color,
  };
}

/** The brand logo as an image layer in the top corner. */
export function newLogoLayer(logoUrl: string): CreativeLayer {
  return {
    id: crypto.randomUUID(),
    type: "image",
    role: "logo",
    src: logoUrl,
    x: 4,
    y: 4,
    width: 20,
    height: 8,
  };
}
