/** Where a placed signature field sits and how big it may get, in % of the page box. */
import { SIGNATURE_FIELD_OPTIONS } from "../signatureFieldTypes";
import type { SignatureFieldType } from "../signatureFieldTypes";
import type { SignaturePosition } from "../../../../supabase/functions/_shared/signature/field-types.ts";

export type { SignaturePosition };

/** The page box's place on screen, from getBoundingClientRect. */
export type PageRect = Pick<DOMRect, "left" | "top" | "width" | "height">;

/** Where a resize started: the pointer, the field's size and its corner. */
export type ResizeStart = {
  x: number;
  y: number;
  w: number;
  h: number;
  fieldX: number;
  fieldY: number;
};

const COLORS = [
  "#3B82F6",
  "#EF4444",
  "#10B981",
  "#F59E0B",
  "#8B5CF6",
  "#EC4899",
];
export const DRAG_THRESHOLD_PX = 4;
const MIN_FIELD_WIDTH = 2;
const MIN_FIELD_HEIGHT = 0.8;
const MAX_FIELD_WIDTH = 80;
const MAX_FIELD_HEIGHT = 40;

export function getRecipientColor(index: number) {
  return COLORS[index % COLORS.length];
}

/** A new field of `type` centred on the click, kept inside the page. */
export function placedPosition(
  type: SignatureFieldType,
  clientX: number,
  clientY: number,
  rect: PageRect,
  page: number,
): SignaturePosition {
  const xPct = ((clientX - rect.left) / rect.width) * 100;
  const yPct = ((clientY - rect.top) / rect.height) * 100;
  const opt = SIGNATURE_FIELD_OPTIONS.find((o) => o.type === type);
  const w = opt?.width ?? 20;
  const h = opt?.height ?? 4;
  return {
    x: Math.max(0, Math.min(100 - w, xPct - w / 2)),
    y: Math.max(0, Math.min(100 - h, yPct - h / 2)),
    width: w,
    height: h,
    page,
  };
}

/** The size after one press of the size buttons, kept inside the limits and the page. */
export function nudgedSize(position: SignaturePosition, delta: number) {
  const width = Math.max(
    MIN_FIELD_WIDTH,
    Math.min(
      MAX_FIELD_WIDTH,
      Math.min(100 - position.x, position.width + delta),
    ),
  );
  const height = Math.max(
    MIN_FIELD_HEIGHT,
    Math.min(
      MAX_FIELD_HEIGHT,
      Math.min(100 - position.y, position.height + delta * 0.4),
    ),
  );
  return { width, height };
}

/** The size while dragging the resize handle to the pointer. */
export function resizedSize(
  start: ResizeStart,
  clientX: number,
  clientY: number,
  rect: PageRect,
) {
  const dx = ((clientX - start.x) / rect.width) * 100;
  const dy = ((clientY - start.y) / rect.height) * 100;
  const maxW = Math.min(
    MAX_FIELD_WIDTH,
    Math.max(MIN_FIELD_WIDTH, 100 - start.fieldX),
  );
  const maxH = Math.min(
    MAX_FIELD_HEIGHT,
    Math.max(MIN_FIELD_HEIGHT, 100 - start.fieldY),
  );
  return {
    width: Math.max(MIN_FIELD_WIDTH, Math.min(maxW, start.w + dx)),
    height: Math.max(MIN_FIELD_HEIGHT, Math.min(maxH, start.h + dy)),
  };
}

/** Where the pointer grabbed the field, in pixels from its corner. */
export function grabOffset(
  position: SignaturePosition,
  clientX: number,
  clientY: number,
  rect: PageRect,
) {
  return {
    x: clientX - rect.left - (position.x / 100) * rect.width,
    y: clientY - rect.top - (position.y / 100) * rect.height,
  };
}

/** Where a dragged field lands, kept inside the page. */
export function draggedPosition(
  position: SignaturePosition,
  clientX: number,
  clientY: number,
  rect: PageRect,
  offset: { x: number; y: number },
): SignaturePosition {
  const xPct = ((clientX - rect.left - offset.x) / rect.width) * 100;
  const yPct = ((clientY - rect.top - offset.y) / rect.height) * 100;
  return {
    ...position,
    x: Math.max(0, Math.min(100 - position.width, xPct)),
    y: Math.max(0, Math.min(100 - position.height, yPct)),
  };
}
