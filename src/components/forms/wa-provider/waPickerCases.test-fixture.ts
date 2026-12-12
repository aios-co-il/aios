/* eslint-disable @typescript-eslint/no-explicit-any -- loose integration rows */
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A seeded WhatsApp connection row. */
function integration(r: () => number, i: number): any {
  return {
    id: `i${i}`,
    integration_type: pickOf(r, ["green_api", "manus_wa", "green_api"]),
    settings: pickOf(r, [
      undefined,
      {},
      { idInstance: "11015551234" },
      { instance_id: "abcd9876", instance_name: "קו ראשי" },
      { instanceId: "zz77", connection_name: "Support" },
    ]),
    display_name: pickOf(r, [null, "", "  ", "Sales line"]),
    owner_name: pickOf(r, [null, "דנה"]),
  };
}

/** One seeded picker: its connections, the starting value and the clicks. */
export function waPickerCase(seed: number): any {
  const r = prng(seed * 2213 + 9);
  const list =
    r() < 0.1
      ? undefined
      : Array.from({ length: Math.floor(r() * 5) }, (_, i) =>
          integration(r, i),
        );
  return {
    list,
    value: pickOf(r, [undefined, "", "i0", "i1", "i3", "gone"]),
    later:
      r() < 0.3
        ? Array.from({ length: Math.floor(r() * 4) }, (_, i) =>
            integration(r, i + 2),
          )
        : null,
    clicks: Array.from({ length: 6 }, () => r()),
  };
}
