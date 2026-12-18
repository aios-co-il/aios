import type { GraphifyNode } from "../hooks/useGraphify";
import type { SimNode } from "./forceLayout";
import { colorFor } from "./nodeKind";

/** One node: a circle sized by degree and, when big or selected, its label. */
export function GraphNodeMark({
  n,
  isSelected,
  onSelect,
}: {
  n: SimNode;
  isSelected: boolean;
  onSelect?: (node: GraphifyNode | null) => void;
}) {
  const r = Math.min(4 + Math.sqrt(n.degree || 1) * 1.6, 18);
  return (
    <g
      transform={`translate(${n.x},${n.y})`}
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        onSelect?.(n);
      }}
    >
      <circle
        r={r}
        fill={colorFor(n.file_type, n.source_file)}
        fillOpacity={isSelected ? 1 : 0.8}
        stroke={isSelected ? "#0f172a" : "white"}
        strokeWidth={isSelected ? 2.5 : 1}
      />
      {(r > 9 || isSelected) && (
        <text
          y={r + 11}
          textAnchor="middle"
          fontSize={10}
          fill="currentColor"
          opacity={0.75}
        >
          {n.label.length > 28 ? n.label.slice(0, 26) + "…" : n.label}
        </text>
      )}
    </g>
  );
}
