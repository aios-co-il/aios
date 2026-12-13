import type { KeyboardEvent } from "react";
import type { CarmenAvatarStyle } from "@/hooks/useCarmenAvatarStyle";

/** The styles Carmen can be drawn in, in picker order. */
export const OPTIONS: Array<{
  style: CarmenAvatarStyle;
  title: string;
  description: string;
}> = [
  {
    style: "orbs",
    title: "ספירות",
    description: "ספירת זכוכית בצבע של כל סקין. ברירת המחדל של המערכת.",
  },
  {
    style: "minime",
    title: "Mini Me",
    description:
      "דמות זכוכית עם עיניים גדולות וזרת בפה, בצבע ובאביזר של כל סקין, בסט זכר או נקבה.",
  },
  {
    style: "character",
    title: "כרמן",
    description: "הדמות המאוירת של כרמן והפורטרטים של הסקינים.",
  },
];

/** Radio-group arrow keys: move to the next or previous style and select it. */
export function selectWithArrows(
  event: KeyboardEvent<HTMLDivElement>,
  current: CarmenAvatarStyle,
  select: (style: CarmenAvatarStyle) => void,
) {
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
    event.key
  ];
  if (!step) {
    return;
  }
  event.preventDefault();
  const index = OPTIONS.findIndex((option) => option.style === current);
  const next = OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length].style;
  select(next);
  event.currentTarget
    .querySelector<HTMLButtonElement>(`[data-style="${next}"]`)
    ?.focus();
}
