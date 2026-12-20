export type CardPosition = { x: number; y: number };
export type CardSizeLimits = { min: number; max: number };

/** Keeps a card of `size` fully inside the viewport, with a small margin. */
export function clampCardPosition(
  pos: CardPosition,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  margin = 8,
): CardPosition {
  const maxX = Math.max(margin, viewport.width - size.width - margin);
  const maxY = Math.max(margin, viewport.height - size.height - margin);
  return {
    x: Math.min(Math.max(pos.x, margin), maxX),
    y: Math.min(Math.max(pos.y, margin), maxY),
  };
}

export function clampCardSize(size: number, limits: CardSizeLimits): number {
  return Math.round(Math.min(Math.max(size, limits.min), limits.max));
}

/**
 * Resizing a square card from its bottom-left corner: dragging out (left or down)
 * grows it, its right edge and top stay put.
 */
export function resizeFromBottomLeft(
  start: { size: number; pos: CardPosition },
  drag: { dx: number; dy: number },
  limits: CardSizeLimits,
): { size: number; pos: CardPosition } {
  const delta = Math.abs(drag.dx) > Math.abs(drag.dy) ? -drag.dx : drag.dy;
  const size = clampCardSize(start.size + delta, limits);
  return {
    size,
    pos: { x: start.pos.x + start.size - size, y: start.pos.y },
  };
}

/** Top-centre of an element (the chat column), where a new card first opens. */
export function centeredInRect(
  rect: { left: number; top: number; width: number },
  size: number,
  topOffset: number,
): CardPosition {
  return {
    x: Math.round(rect.left + (rect.width - size) / 2),
    y: Math.round(rect.top + topOffset),
  };
}
