import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import {
  centeredInRect,
  clampCardPosition,
  type CardPosition,
  type CardSizeLimits,
} from "./cardGeometry";
import { readStoredJson, writeStoredJson } from "./cardStorage";
import { useCardResize } from "./useCardResize";

export { clampCardPosition, type CardPosition } from "./cardGeometry";

function isPosition(v: unknown): v is CardPosition {
  const p = v as CardPosition | null;
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
}

interface DraggableCardOptions {
  /** Square size in px, resizable from the card's corner and remembered per browser. */
  size: { storageKey: string; initial: number; limits: CardSizeLimits };
  /** With no saved position, the card first opens at the top centre of this element. */
  anchor?: RefObject<HTMLElement>;
  anchorTopOffset?: number;
}

/**
 * Drag a fixed-position card around the screen (like a Zoom video window) and
 * resize it from its corner. The last position and size are remembered per browser.
 */
export function useDraggableCard(
  storageKey: string,
  fallback: CardPosition,
  options: DraggableCardOptions,
) {
  const ref = useRef<HTMLDivElement>(null);
  const hasStored = useRef(readStoredJson(storageKey, isPosition) !== null);
  const [pos, setPos] = useState<CardPosition>(
    () => readStoredJson(storageKey, isPosition) ?? fallback,
  );
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null);

  const clampToView = useCallback((p: CardPosition) => {
    const el = ref.current;
    return clampCardPosition(
      p,
      { width: el?.offsetWidth ?? 0, height: el?.offsetHeight ?? 0 },
      { width: window.innerWidth, height: window.innerHeight },
    );
  }, []);
  const savePos = useCallback(
    (p: CardPosition) => writeStoredJson(storageKey, p),
    [storageKey],
  );
  const resize = useCardResize({
    ...options.size,
    pos,
    setPos: (p) => setPos(clampToView(p)),
    onDone: savePos,
  });

  // First open: centre the card over the chat column instead of a fixed corner.
  const { anchor, anchorTopOffset = 64 } = options;
  const initialSize = useRef(resize.size);
  useEffect(() => {
    const rect = anchor?.current?.getBoundingClientRect();
    if (!hasStored.current && rect && rect.width > 0) {
      setPos(
        clampToView(centeredInRect(rect, initialSize.current, anchorTopOffset)),
      );
    }
  }, [anchor, anchorTopOffset, clampToView]);

  // Keep the card visible after a window resize.
  useEffect(() => {
    const onResize = () => setPos((p) => clampToView(p));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [clampToView]);

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    // Buttons inside the card keep working as buttons.
    if ((e.target as HTMLElement).closest("button, a")) {
      return;
    }
    drag.current = {
      dx: e.clientX - pos.x,
      dy: e.clientY - pos.y,
      id: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) {
      return;
    }
    setPos(clampToView({ x: e.clientX - d.dx, y: e.clientY - d.dy }));
  }
  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (!drag.current) {
      return;
    }
    drag.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    hasStored.current = true;
    setPos((p) => {
      savePos(p);
      return p;
    });
  }

  return {
    ref,
    size: resize.size,
    style: { left: pos.x, top: pos.y, width: resize.size },
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
    },
    resizeHandle: resize.handle,
  };
}
