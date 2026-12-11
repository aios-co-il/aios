import type { CSSProperties } from "react";

import { isIconLayer } from "../layerMarks";
import { overlayBoxStyle } from "../rtlText";
import type { CreativeLayer } from "../types";

/** Position, box and type styles of an overlay layer, in percent of the canvas. */
export function canvasLayerStyle(layer: CreativeLayer): CSSProperties {
  return {
    left: `${layer.x}%`,
    top: `${layer.y}%`,
    width: `${layer.width}%`,
    height: `${layer.height}%`,
    display: layer.type === "text" || isIconLayer(layer) ? "flex" : undefined,
    alignItems:
      layer.type === "text" || isIconLayer(layer) ? "center" : undefined,
    ...overlayBoxStyle(layer.textAlign),
    background:
      layer.type === "shape" ? (layer.fill ?? "#0f172acc") : undefined,
    borderRadius: layer.type === "shape" ? layer.borderRadius : undefined,
    transform: layer.rotation ? `rotate(${layer.rotation}deg)` : undefined,
    transformOrigin: "center center",
    boxShadow: layer.boxShadow,
    opacity: layer.opacity,
    color: layer.color ?? "#fff",
    fontFamily: layer.fontFamily ?? "Rubik",
    fontSize: `${layer.fontSize ?? 24}px`,
    fontWeight: layer.fontWeight ?? "600",
    letterSpacing: layer.letterSpacing,
    lineHeight: layer.lineHeight ?? 1.05,
    textShadow:
      layer.type === "text"
        ? (layer.textShadow ?? "0 2px 14px rgba(0,0,0,0.35)")
        : undefined,
  };
}
