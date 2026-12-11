import { type RefObject, useEffect, useRef } from "react";

import type { CreativeLayer } from "../types";

export type DragMode = "move" | "resize-se";

interface DragState {
  mode: DragMode;
  layerId: string;
  startX: number;
  startY: number;
  origin: CreativeLayer;
}

/** Move or resize a layer by mouse, in percent of the canvas, clamped inside it. */
export function useLayerDrag(
  canvasRef: RefObject<HTMLDivElement>,
  updateLayer: (layerId: string, patch: Partial<CreativeLayer>) => void,
) {
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    function onMove(event: MouseEvent) {
      const drag = dragRef.current;
      const canvas = canvasRef.current;
      if (!drag || !canvas) {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const dx = ((event.clientX - drag.startX) / rect.width) * 100;
      const dy = ((event.clientY - drag.startY) / rect.height) * 100;

      if (drag.mode === "move") {
        updateLayer(drag.layerId, {
          x: clamp(drag.origin.x + dx, 0, 100 - drag.origin.width),
          y: clamp(drag.origin.y + dy, 0, 100 - drag.origin.height),
        });
        return;
      }

      updateLayer(drag.layerId, {
        width: clamp(drag.origin.width + dx, 8, 100 - drag.origin.x),
        height: clamp(drag.origin.height + dy, 6, 100 - drag.origin.y),
      });
    }

    function onUp() {
      dragRef.current = null;
    }

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [canvasRef, updateLayer]);

  return dragRef;
}

/** Keep a value inside [min, max]. */
function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}
