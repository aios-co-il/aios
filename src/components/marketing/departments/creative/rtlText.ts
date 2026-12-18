import type { CSSProperties } from "react";

export type CreativeTextAlign = "right" | "center" | "left";

/** Overlay geometry stays LTR so `left`/`flex-end` stay physical. Hebrew lives only on the type. */
export const overlayBoxDir = "ltr" as const;

/** Forced RTL for every Hebrew copy layer — never `auto` (Latin tokens like AI/GEO flip the line). */
export const hebrewTextDir = "rtl" as const;

export function hebrewTextAlign(
  align?: CreativeTextAlign | null,
): CreativeTextAlign {
  return align === "center" || align === "left" ? align : "right";
}

export function overlayFlexJustify(
  align?: CreativeTextAlign | null,
): CSSProperties["justifyContent"] {
  const resolved = hebrewTextAlign(align);
  if (resolved === "center") {
    return "center";
  }
  if (resolved === "left") {
    return "flex-start";
  }
  return "flex-end";
}

export function hebrewTextStyle(
  align?: CreativeTextAlign | null,
): CSSProperties {
  return {
    direction: "rtl",
    unicodeBidi: "isolate",
    textAlign: hebrewTextAlign(align),
  };
}

export function overlayBoxStyle(
  align?: CreativeTextAlign | null,
): CSSProperties {
  return {
    direction: "ltr",
    justifyContent: overlayFlexJustify(align),
    textAlign: hebrewTextAlign(align),
  };
}
