import type { MemoryTreeNode } from "../useAgentMemory";

/** Aggregate memory rows by category and subcategory for the library navigation. */
export function buildTree(
  rows: Array<{ category: string | null; subcategory: string | null }>,
): Array<MemoryTreeNode> {
  const byCat = new Map<string, Map<string, number>>();
  for (const r of rows) {
    const cat = r.category || "other";
    let subMap = byCat.get(cat);
    if (!subMap) {
      subMap = new Map();
      byCat.set(cat, subMap);
    }
    const subKey = r.subcategory || "__root__";
    subMap.set(subKey, (subMap.get(subKey) ?? 0) + 1);
  }

  return Array.from(byCat.entries())
    .map(([category, subMap]) => {
      const total = Array.from(subMap.values()).reduce((a, b) => a + b, 0);
      const subcategories = Array.from(subMap.entries())
        .filter(([k]) => k !== "__root__")
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => (a.name < b.name ? 1 : -1)); // desc (months/newest first)

      return { category, count: total, subcategories };
    })
    .sort((a, b) => b.count - a.count);
}
