import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import {
  clampCardSize,
  resizeFromBottomLeft,
  type CardPosition,
  type CardSizeLimits,
} from "./cardGeometry";
import { readStoredJson, writeStoredJson } from "./cardStorage";

const KEY_STEPS: Record<string, number> = {
  ArrowUp: 16,
  ArrowLeft: 16,
  ArrowDown: -16,
  ArrowRight: -16,
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

interface CardResizeOptions {
  storageKey: string;
  initial: number;
  limits: CardSizeLimits;
  pos: CardPosition;
  setPos: (pos: CardPosition) => void;
  onDone: (pos: CardPosition) => void;
}

type ResizeDrag = {
  id: number;
  startX: number;
  startY: number;
  size: number;
  pos: CardPosition;
};

/**
 * Square card size that the user drags from the bottom-left corner handle.
 * The size is remembered per browser.
 */
export function useCardResize({
  storageKey,
  initial,
  limits,
  pos,
  setPos,
  onDone,
}: CardResizeOptions) {
  const [size, setSize] = useState(() =>
    clampCardSize(
      readStoredJson(storageKey, isFiniteNumber) ?? initial,
      limits,
    ),
  );
  const drag = useRef<ResizeDrag | null>(null);
  const latest = useRef({ size, pos });
  latest.current = { size, pos };

  function onPointerDown(e: PointerEvent<HTMLElement>) {
    // The card itself is draggable: this corner resizes instead of moving it.
    e.stopPropagation();
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      size,
      pos,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: PointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) {
      return;
    }
    e.stopPropagation();
    const next = resizeFromBottomLeft(
      d,
      { dx: e.clientX - d.startX, dy: e.clientY - d.startY },
      limits,
    );
    setSize(next.size);
    setPos(next.pos);
  }
  function onPointerUp(e: PointerEvent<HTMLElement>) {
    if (!drag.current) {
      return;
    }
    e.stopPropagation();
    drag.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    writeStoredJson(storageKey, latest.current.size);
    onDone(latest.current.pos);
  }

  // Keyboard users grow or shrink the card with the arrow keys.
  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    const step = KEY_STEPS[e.key];
    if (!step) {
      return;
    }
    e.preventDefault();
    const next = resizeFromBottomLeft(
      { size, pos },
      { dx: -step, dy: 0 },
      limits,
    );
    setSize(next.size);
    setPos(next.pos);
    writeStoredJson(storageKey, next.size);
    onDone(next.pos);
  }

  return {
    size,
    handle: {
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
  };
}
