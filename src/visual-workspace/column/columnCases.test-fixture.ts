/* eslint-disable @typescript-eslint/no-explicit-any -- loose fake columns */
import { createElement } from "react";
import { prng } from "@/components/dynamic-tables/category-sync/categorySyncCases.test-fixture";

/** The current case and every callback the column made. */
export const cc: { c: any; log: Array<string> } = { c: null, log: [] };

/** Records one callback. */
export function rec(kind: string, ...v: Array<unknown>) {
  cc.log.push(kind + " " + JSON.stringify(v));
}

/** Picks one item of `list`. */
function pickOf<T>(r: () => number, list: Array<T>): T {
  return list[Math.floor(r() * list.length)];
}

/** A tiny icon stand-in. */
function Icon() {
  return createElement("b", null, "i");
}

/** One module with optional children. */
function makeModule(r: () => number, i: number): any {
  const kids = pickOf(r, [0, 0, 1, 2]);
  return {
    module: { key: "m" + i, label: "מודול " + i, route: "/m" + i, icon: Icon },
    children: Array.from({ length: kids }, (_, k) => ({
      key: "m" + i + "c" + k,
      label: "ילד " + k,
      route: "/m" + i + "/c" + k,
      icon: Icon,
    })),
    hidden: r() < 0.3,
    customLabel: pickOf(r, [null, "שם אישי"]),
  };
}

/** One seeded column and what the flow does with it. */
export function makeColumnCase(seed: number): any {
  const r = prng(seed * 4241 + 5);
  const special = pickOf(r, [undefined, undefined, "orphans", "hidden"]);
  return {
    column: {
      id: special ?? "tab:crm:לקוחות",
      tabId: special ? null : "crm",
      tabLabel: "CRM",
      sectionLabel: "לקוחות",
      customSectionLabel: pickOf(r, [null, "שם קטגוריה"]),
      customTabLabel: pickOf(r, [null, "טאב"]),
      modules: Array.from({ length: pickOf(r, [0, 1, 3]) }, (_, i) =>
        makeModule(r, i),
      ),
      isSpecial: special,
    },
    isOver: r() < 0.3,
    section: pickOf(r, [null, "enter", "escape", "check", "x"]),
    sectionText: pickOf(r, ["", "חדש"]),
    moduleIndex: pickOf(r, [null, 0, 1, 2]),
    moduleAct: pickOf(r, [
      "rename-enter",
      "rename-escape",
      "rename-check",
      "toggle",
    ]),
    moduleText: pickOf(r, ["", "X"]),
  };
}

/** A ModuleCard stand-in that shows its props and exposes its callbacks. */
export function StubModuleCard(p: any) {
  return createElement(
    "div",
    { "data-card": p.cardId },
    JSON.stringify({ k: p.node.module.key, h: p.node.hidden }),
    createElement("button", { "data-act": "rename", onClick: p.onRename }),
    createElement("button", {
      "data-act": "toggle",
      onClick: p.onToggleVisibility,
    }),
  );
}
