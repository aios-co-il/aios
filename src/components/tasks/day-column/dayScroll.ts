import { useEffect, useRef, type WheelEvent } from "react";
import { workdaySlotIndex } from "@/lib/taskWorkdayHours";
import { SLOT_HEIGHT, TIME_SLOTS, halfHourSlot } from "./dayColumnTypes";

/** A ref for the slot list that, on today's column, scrolls to just before the current time on mount. */
export function useScrollToNow(today: boolean) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (today && scrollContainerRef.current) {
      const currentSlotIndex = workdaySlotIndex(halfHourSlot(new Date()));
      const scrollToIndex = Math.max(
        0,
        Math.min(TIME_SLOTS.length - 1, currentSlotIndex - 2),
      );
      scrollContainerRef.current.scrollTop = scrollToIndex * SLOT_HEIGHT;
    }
  }, [today]);
  return scrollContainerRef;
}

/** Passes a mostly sideways wheel to the nearest ancestor that scrolls sideways. */
export function forwardSidewaysWheel(e: WheelEvent<HTMLDivElement>): void {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) {
    return;
  }
  let el: HTMLElement | null = e.currentTarget.parentElement;
  while (el) {
    const ox = window.getComputedStyle(el).overflowX;
    if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth) {
      el.scrollLeft += e.deltaX;
      e.preventDefault();
      break;
    }
    el = el.parentElement;
  }
}
