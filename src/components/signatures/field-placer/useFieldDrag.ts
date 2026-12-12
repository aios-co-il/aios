/** Dragging and resizing a placed field, by its box or its corner handle. */
import { useEffect, useRef } from "react";
import type { DocumentField } from "../signatureFieldTypes";
import {
  draggedPosition,
  grabOffset,
  type ResizeStart,
  resizedSize,
} from "./fieldGeometry";
import { repositionField } from "./fieldEdits";

type DragOptions = {
  containerRef: React.RefObject<HTMLDivElement>;
  fieldsRef: React.MutableRefObject<Array<DocumentField>>;
  onFieldsChange: (fields: Array<DocumentField>) => void;
  setSelectedFieldId: (id: string | null) => void;
};

/** Pointer-down handlers for a field's box and handle, and the window listeners that follow them. */
export function useFieldDrag(options: DragOptions) {
  const { containerRef, fieldsRef, onFieldsChange, setSelectedFieldId } =
    options;
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const activeDragIdRef = useRef<string | null>(null);
  const activeResizeIdRef = useRef<string | null>(null);
  const resizeStartRef = useRef<ResizeStart | null>(null);

  function startDrag(e: React.PointerEvent, fieldId: string) {
    if ((e.target as HTMLElement).closest("[data-resize-handle]")) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    setSelectedFieldId(fieldId);
    const container = containerRef.current;
    const field = fieldsRef.current.find((f) => f.id === fieldId);
    if (!container || !field) {
      return;
    }

    const rect = container.getBoundingClientRect();
    dragOffsetRef.current = grabOffset(
      field.position,
      e.clientX,
      e.clientY,
      rect,
    );
    activeDragIdRef.current = fieldId;
    activeResizeIdRef.current = null;
    resizeStartRef.current = null;
  }

  function startResize(e: React.PointerEvent, fieldId: string) {
    e.stopPropagation();
    e.preventDefault();
    setSelectedFieldId(fieldId);
    const field = fieldsRef.current.find((f) => f.id === fieldId);
    if (!field) {
      return;
    }
    activeResizeIdRef.current = fieldId;
    activeDragIdRef.current = null;
    resizeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      w: field.position.width,
      h: field.position.height,
      fieldX: field.position.x,
      fieldY: field.position.y,
    };
  }

  useEffect(() => {
    function onPointerMove(e: PointerEvent) {
      const container = containerRef.current;
      if (!container) {
        return;
      }

      const rect = container.getBoundingClientRect();
      const start = resizeStartRef.current;
      if (activeResizeIdRef.current && start) {
        const size = resizedSize(start, e.clientX, e.clientY, rect);
        onFieldsChange(
          repositionField(
            fieldsRef.current,
            activeResizeIdRef.current,
            () => size,
          ),
        );
        return;
      }

      const dragId = activeDragIdRef.current;
      if (!dragId || !fieldsRef.current.some((f) => f.id === dragId)) {
        return;
      }
      onFieldsChange(
        repositionField(fieldsRef.current, dragId, (position) =>
          draggedPosition(
            position,
            e.clientX,
            e.clientY,
            rect,
            dragOffsetRef.current,
          ),
        ),
      );
    }

    function onPointerUp() {
      activeDragIdRef.current = null;
      activeResizeIdRef.current = null;
      resizeStartRef.current = null;
    }
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [onFieldsChange]);

  return { startDrag, startResize };
}
