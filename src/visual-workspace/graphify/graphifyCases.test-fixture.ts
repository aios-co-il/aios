/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake hook answers */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every hook call the view made. */
export const gv: { c: any; log: Array<string> } = { c: null, log: [] };

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

const COMMUNITIES = [
  {
    group_key: "src/components",
    name: "src/components",
    nodes: 500,
    file_types: { code: 480, document: 20 },
  },
  {
    group_key: "supabase/functions",
    name: "Edge",
    nodes: 12,
    file_types: null,
  },
  {
    group_key: "docs",
    name: "docs",
    nodes: 3,
    file_types: { a: 1, b: 1, c: 1, d: 1, e: 1 },
  },
  { group_key: "קבצי תצורה", name: "קבצי תצורה", nodes: 2, file_types: {} },
];
const SOURCES = [
  null,
  "src/components/A.tsx",
  "supabase/functions/x/index.ts",
  "docs/readme.md",
  "package.json",
  "other/deep/file.ts",
];

/** One seeded case: the hook answers and what the flow does. */
export function makeGraphifyCase(seed: number): any {
  const r = prng(seed * 6007 + 11);
  const communities = COMMUNITIES.filter(() => r() < 0.7);
  const hitCount = pickOf(r, [0, 1, 3]);
  return {
    overview: pickOf(r, [
      { isLoading: true },
      { error: { message: "graph limited to admins" } },
      { error: { message: "boom" } },
      { error: { message: "rate limited" } },
      { data: null },
      { data: { active: false } },
      ...Array.from({ length: 6 }, () => ({
        data: {
          active: true,
          node_count: pickOf(r, [undefined, 0, 12345]),
          edge_count: pickOf(r, [undefined, 7, 98765]),
          commit_sha: pickOf(r, [undefined, "abcdef0123456789"]),
          communities: r() < 0.1 ? undefined : communities,
        },
      })),
    ]),
    hits: Array.from({ length: hitCount }, (_, i) => ({
      node_id: "h" + i,
      label: "hit" + i,
      file_type: "code",
      source_file: pickOf(r, SOURCES),
      source_location: null,
      community_name: pickOf(r, [null, null, "Edge", "nope"]),
      distance: pickOf(r, [0, 1, 2]),
      connections: [],
    })),
    searching: r() < 0.2,
    subgraph: pickOf(r, [
      { isLoading: true },
      { data: undefined },
      { data: { nodes: [], edges: [] } },
      {
        data: {
          nodes: [
            {
              id: "n1",
              label: "Node 1",
              file_type: pickOf(r, [null, "code"]),
              source_file: pickOf(r, [null, "src/a.ts"]),
              source_location: pickOf(r, [null, "L3"]),
              degree: 4,
            },
            {
              id: "n2",
              label: "Node 2",
              file_type: null,
              source_file: null,
              source_location: null,
              degree: 0,
            },
          ],
          edges: [{ source: "n1", target: "n2", relation: "r", weight: null }],
        },
      },
    ]),
    query: pickOf(r, [null, "a", "ab", "  x ", "comp"]),
    openFrom: pickOf(r, ["card", "hit", null]),
    cardIndex: Math.floor(r() * 4),
    pickNode: pickOf(r, [null, "n1", "n2", "bg"]),
    back: r() < 0.6,
  };
}
