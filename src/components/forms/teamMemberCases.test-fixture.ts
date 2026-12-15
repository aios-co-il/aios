/* eslint-disable @typescript-eslint/no-explicit-any -- loose seeded cases */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

const NAMES = ["דנה", "יובל", "Avi", "דנה כהן", "Noa", "רון"];

/** Some seeded team members, or none. */
function members(r: () => number, prefix: string): any {
  const kind = pickOf(r, ["list", "list", "empty", "none"]);
  if (kind === "none") {
    return undefined;
  }
  const n = kind === "empty" ? 0 : 1 + Math.floor(r() * 3);
  return Array.from({ length: n }, (_, i) => ({
    id: r() < 0.15 ? "shared" : `${prefix}-${i}`,
    full_name: pickOf(r, NAMES),
  }));
}

/** One seeded selector: its lists, starting values and actions. */
export function teamMemberCase(seed: number): any {
  const r = prng(seed * 5153 + 3);
  return {
    campaigners: members(r, "c"),
    sales: members(r, "s"),
    defaults: {
      campaigner_id: pickOf(r, ["", "c-0", "shared", "x"]),
      sales_person_id: pickOf(r, ["", "s-1", "shared"]),
    },
    disabled: r() < 0.15,
    actions: Array.from({ length: 6 }, () => [r(), r()]),
  };
}
