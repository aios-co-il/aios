import { useRef, useState } from "react";

/** The SVG view box, zoomed by the wheel and panned by dragging. */
export function usePanZoom() {
  const [viewBox, setViewBox] = useState("0 0 1000 700");
  const dragRef = useRef<{
    startX: number;
    startY: number;
    vb: Array<number>;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  /** Zooms around the center of the view. */
  function handleWheel(e: React.WheelEvent) {
    const [x, y, w, h] = viewBox.split(" ").map(Number);
    const factor = e.deltaY > 0 ? 1.15 : 0.87;
    const nw = w * factor,
      nh = h * factor;
    setViewBox(`${x + (w - nw) / 2} ${y + (h - nh) / 2} ${nw} ${nh}`);
  }

  /** Starts a pan. */
  function handlePointerDown(e: React.PointerEvent) {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      vb: viewBox.split(" ").map(Number),
    };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  }

  /** Moves the view with the pointer while panning. */
  function handlePointerMove(e: React.PointerEvent) {
    if (!dragRef.current || !svgRef.current) {
      return;
    }
    const { startX, startY, vb } = dragRef.current;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = vb[2] / rect.width,
      scaleY = vb[3] / rect.height;
    setViewBox(
      `${vb[0] - (e.clientX - startX) * scaleX} ${vb[1] - (e.clientY - startY) * scaleY} ${vb[2]} ${vb[3]}`,
    );
  }

  /** Ends a pan. */
  function handlePointerUp() {
    dragRef.current = null;
  }

  return {
    viewBox,
    setViewBox,
    svgRef,
    handlers: {
      onWheel: handleWheel,
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
    },
  };
}
