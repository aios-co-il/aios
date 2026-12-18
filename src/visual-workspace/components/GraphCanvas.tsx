import { useEffect, useMemo, useState } from "react";
import type { GraphifyNode, GraphifyEdge } from "../hooks/useGraphify";
import { fitViewBox, runForceLayout, type SimNode } from "../graph/forceLayout";
import { GraphNodeMark } from "../graph/GraphNodeMark";
import { usePanZoom } from "../graph/usePanZoom";

export { GraphLegend } from "../graph/GraphLegend";

/**
 * Lays the graph out off-screen, then renders a static SVG
 * (pan/zoom via viewBox).
 */
export function GraphCanvas({
  nodes,
  edges,
  onSelect,
  selectedId,
}: {
  nodes: Array<GraphifyNode>;
  edges: Array<GraphifyEdge>;
  onSelect?: (node: GraphifyNode | null) => void;
  selectedId?: string | null;
}) {
  const [layout, setLayout] = useState<Array<SimNode> | null>(null);
  const { viewBox, setViewBox, svgRef, handlers } = usePanZoom();

  const nodeIndex = useMemo(
    () => new Map(nodes.map((n, i) => [n.id, i])),
    [nodes],
  );

  useEffect(() => {
    if (!nodes.length) {
      setLayout(null);
      return;
    }
    const sim = runForceLayout(nodes, edges, nodeIndex);
    setLayout(sim);
    setViewBox(fitViewBox(sim));
  }, [nodes, edges, nodeIndex, setViewBox]);

  const positioned = useMemo(() => {
    if (!layout) {
      return { byId: new Map<string, SimNode>(), list: [] as Array<SimNode> };
    }
    return { byId: new Map(layout.map((n) => [n.id, n])), list: layout };
  }, [layout]);

  if (!layout) {
    return (
      <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
        אין נתונים להצגה
      </div>
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={viewBox}
      className="w-full h-full cursor-grab active:cursor-grabbing select-none"
      {...handlers}
      onClick={() => onSelect?.(null)}
    >
      <g stroke="currentColor" strokeOpacity={0.12}>
        {edges.map((e, i) => {
          const s = positioned.byId.get(e.source),
            t = positioned.byId.get(e.target);
          if (!s || !t) {
            return null;
          }
          return (
            <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} strokeWidth={1} />
          );
        })}
      </g>
      {positioned.list.map((n) => (
        <GraphNodeMark
          key={n.id}
          n={n}
          isSelected={n.id === selectedId}
          onSelect={onSelect}
        />
      ))}
    </svg>
  );
}
