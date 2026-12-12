/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake sitemap */
import { createElement } from "react";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case, the captured drag handler and every call made. */
export const st: { c: any; log: Array<string>; onDragEnd?: (e: any) => void } =
  { c: null, log: [] };

/** Records one observable effect. */
export function rec(kind: string, ...v: Array<unknown>) {
  st.log.push(kind + " " + JSON.stringify(v));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

const TABS = ["daily", "sales", "marketing", "admin"];

/** One module node. */
function node(key: string, hidden: boolean): any {
  return {
    module: { key, label: key, route: "/" + key },
    children: [],
    hidden,
    customLabel: null,
  };
}

/** One seeded sitemap and what the flow does with it. */
export function makeTreeCase(seed: number): any {
  const r = prng(seed * 6151 + 31);
  const columns: Array<any> = [];
  let n = 0;
  for (const tab of TABS) {
    const count = pickOf(r, [0, 1, 2]);
    for (let i = 0; i < count; i++) {
      columns.push({
        id: `tab:${tab}:s${i}`,
        tabId: tab,
        tabLabel: tab,
        sectionLabel: "s" + i,
        customSectionLabel: null,
        customTabLabel: i === 0 ? pickOf(r, [null, "שם " + tab]) : null,
        modules: Array.from({ length: pickOf(r, [0, 1, 2]) }, () =>
          node("m" + n++, r() < 0.3),
        ),
      });
    }
  }
  for (const kind of ["orphans", "hidden"].filter(() => r() < 0.7)) {
    columns.push({
      id: kind,
      tabId: null,
      tabLabel: "",
      sectionLabel: kind,
      customSectionLabel: null,
      customTabLabel: null,
      modules: [node("m" + n++, kind === "hidden")],
      isSpecial: kind,
    });
  }
  const keys = Array.from({ length: n }, (_, i) => "m" + i);
  return {
    isReady: r() < 0.9,
    columns,
    tabEdits: Array.from({ length: pickOf(r, [0, 1, 2]) }, () => ({
      tab: pickOf(r, TABS),
      how: pickOf(r, ["enter", "escape", "check", "x", "other-tab"]),
      text: pickOf(r, ["", "חדש"]),
    })),
    columnCalls: pickOf(r, [0, 1, 3]),
    drags: Array.from({ length: pickOf(r, [0, 2, 4]) }, () => ({
      over: pickOf(r, [
        null,
        {
          data: {
            current: { type: "section", tabId: "sales", sectionLabel: "s1" },
          },
        },
        { data: { current: { type: "special", kind: "hidden" } } },
        { data: { current: { type: "special", kind: "orphans" } } },
        { data: { current: undefined } },
      ]),
      moduleKey: pickOf(r, [undefined, "nope", ...keys]),
    })),
  };
}

/** A CategoryColumn stand-in that shows its column and exposes its callbacks. */
export function StubColumn(p: any) {
  return createElement(
    "div",
    { "data-col": p.column.id },
    p.column.id,
    createElement("button", {
      "data-act": "section",
      onClick: () => p.onRenameSection("S!"),
    }),
    createElement("button", {
      "data-act": "tab",
      onClick: () => p.onRenameTab("T!"),
    }),
    createElement("button", {
      "data-act": "module",
      onClick: () => p.onRenameModule({ key: "mx" }, "M!"),
    }),
    createElement("button", {
      "data-act": "toggle",
      onClick: () => p.onToggleModuleVisibility({ key: "mx" }, true),
    }),
  );
}
