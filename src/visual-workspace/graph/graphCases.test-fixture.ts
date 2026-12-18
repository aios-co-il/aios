import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";
import type { GraphifyEdge, GraphifyNode } from "../hooks/useGraphify";

const FILES = [
  null,
  "supabase/functions/a/index.ts",
  "src/pages/A.tsx",
  "src/hooks/useA.ts",
  "src/components/A.tsx",
  "src/visual-workspace/B.tsx",
  "src/lib/a.ts",
  "src/contexts/A.tsx",
  "src/integrations/x.ts",
  "docs/a.md",
];
const TYPES = [null, "code", "concept", "rationale", "document"];
const LABELS = ["A", "useThing", "רכיב ארוך מאוד שצריך להיחתך באמצע השם"];

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** One seeded graph: nodes, edges (some dangling) and a selection. */
export function makeGraphCase(seed: number) {
  const r = prng(seed * 7919 + 3);
  const size = pickOf(r, [0, 1, 2, 5, 12, 40, 210]);
  const nodes: Array<GraphifyNode> = Array.from({ length: size }, (_, i) => ({
    id: "n" + i,
    label: pickOf(r, LABELS) + i,
    file_type: pickOf(r, TYPES),
    source_file: pickOf(r, FILES),
    source_location: null,
    degree: Math.floor(r() * 120),
  }));
  const edgeCount = size ? Math.floor(r() * size * 1.5) : 0;
  const edges: Array<GraphifyEdge> = Array.from({ length: edgeCount }, () => ({
    source: "n" + Math.floor(r() * (size + 1)),
    target: "n" + Math.floor(r() * size),
    relation: "imports",
    weight: null,
  }));
  return {
    nodes,
    edges,
    selectedId: pickOf(r, [null, "n0", "n1", "zz"]),
    wheel: pickOf(r, [0, 120, -120]),
    drag:
      r() < 0.5 ? [Math.floor(r() * 80) - 40, Math.floor(r() * 80) - 40] : null,
    clickNode: pickOf(r, [null, 0, 1]),
    clickBackground: r() < 0.4,
    withSelect: r() < 0.8,
    rand: Math.floor(r() * 1e6),
  };
}

/** Every pair of file type and source file, for the kind grid. */
export const KIND_GRID = TYPES.flatMap((t) =>
  FILES.map((f) => [t, f] as const),
);
