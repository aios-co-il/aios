/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { createHash } from "node:crypto";
import { createElement } from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SitemapTree } from "./SitemapTree";
import { makeTreeCase, rec, st } from "../tree/sitemapTreeCases.test-fixture";

vi.mock("../hooks/useSitemap", () => ({
  useSitemap: () => ({
    isReady: st.c.isReady,
    columns: st.c.columns,
    moveModule: (m: any, to: any) => rec("move", m.key, to),
    toggleVisibility: (m: any, v: boolean) => rec("visibility", m.key, v),
    renameTab: (t: string, l: string) => rec("renameTab", t, l),
    renameSection: (t: string, s: string, l: string) =>
      rec("renameSection", t, s, l),
    renameModule: (m: any, l: string) => rec("renameModule", m.key, l),
  }),
}));
vi.mock("@dnd-kit/core", () => ({
  DndContext: (p: any) => {
    st.onDragEnd = p.onDragEnd;
    return createElement("div", { "data-dnd": p.sensors }, p.children);
  },
  PointerSensor: "PointerSensor",
  useSensor: (s: unknown, o: unknown) => JSON.stringify([s, o]),
  useSensors: (...s: Array<unknown>) => s.join("|"),
}));
vi.mock("./CategoryColumn", async () => ({
  CategoryColumn: (await import("../tree/sitemapTreeCases.test-fixture"))
    .StubColumn,
}));

/** Opens a tab's rename and ends it the way the case says. */
function editTab(root: HTMLElement, edit: any) {
  const pencils = root.querySelectorAll('button[title="ערוך שם תפריט"]');
  const idx = ["daily", "sales", "marketing", "admin"].indexOf(edit.tab);
  if (!pencils[idx]) {
    return;
  }
  fireEvent.click(pencils[idx]);
  const input = root.querySelector("input");
  if (!input) {
    return;
  }
  fireEvent.change(input, { target: { value: edit.text } });
  if (edit.how === "enter") {
    fireEvent.keyDown(input, { key: "Enter" });
  } else if (edit.how === "escape") {
    fireEvent.keyDown(input, { key: "Escape" });
  } else if (edit.how === "other-tab") {
    const other = root.querySelector('button[title="ערוך שם תפריט"]');
    if (other) {
      fireEvent.click(other);
    }
  } else {
    const buttons = input.parentElement?.querySelectorAll("button") ?? [];
    const btn = edit.how === "check" ? buttons[0] : buttons[1];
    if (btn) {
      fireEvent.click(btn);
    }
  }
}

/** Runs one seeded flow and returns its digest. */
function digestOf(seed: number): string {
  cleanup();
  st.c = makeTreeCase(seed);
  st.log = [];
  st.onDragEnd = undefined;
  const { container } = render(<SitemapTree />);
  const shots = [container.innerHTML];
  for (const edit of st.c.tabEdits) {
    editTab(container, edit);
    shots.push(container.innerHTML);
  }
  const buttons = container.querySelectorAll("[data-act]");
  for (let i = 0; i < st.c.columnCalls; i++) {
    const b = buttons[(i * 5 + seed) % Math.max(buttons.length, 1)];
    if (b) {
      fireEvent.click(b);
    }
  }
  for (const d of st.c.drags) {
    act(() =>
      st.onDragEnd?.({
        active: { data: { current: { moduleKey: d.moduleKey } } },
        over: d.over,
      }),
    );
  }
  shots.push(container.innerHTML);
  const state = JSON.stringify({ shots, log: st.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("SitemapTree characterization", () => {
  it("keeps the same DOM, renames and drops for 300 seeded flows", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 300; seed++) {
      digests.push(seed + ":" + digestOf(seed));
    }
    expect(digests).toMatchSnapshot();
  });
});
