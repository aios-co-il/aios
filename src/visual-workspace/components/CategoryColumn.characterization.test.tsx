import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryColumn } from "./CategoryColumn";
import { cc, makeColumnCase, rec } from "../column/columnCases.test-fixture";

vi.mock("@dnd-kit/core", () => ({
  // Recorded once per distinct argument: render counts are not behaviour.
  useDroppable: (a: unknown) => {
    const entry = "droppable " + JSON.stringify([a]);
    if (!cc.log.includes(entry)) {
      rec("droppable", a);
    }
    return { setNodeRef: () => {}, isOver: cc.c.isOver };
  },
}));
vi.mock("./ModuleCard", async () => {
  const f = await import("../column/columnCases.test-fixture");
  return { ModuleCard: f.StubModuleCard };
});

/** Ends an inline edit the way the case says. */
function finish(root: HTMLElement, how: string, text: string) {
  const input = root.querySelector("input");
  if (!input) {
    return;
  }
  fireEvent.change(input, { target: { value: text } });
  if (how.endsWith("enter")) {
    fireEvent.keyDown(input, { key: "Enter" });
  } else if (how.endsWith("escape")) {
    fireEvent.keyDown(input, { key: "Escape" });
  } else {
    const buttons = input.parentElement?.querySelectorAll("button") ?? [];
    const btn = how.endsWith("x") ? buttons[1] : buttons[0];
    if (btn) {
      fireEvent.click(btn);
    }
  }
}

/** Runs one seeded flow and returns its digest. */
function digestOf(seed: number): string {
  cleanup();
  cc.c = makeColumnCase(seed);
  cc.log = [];
  const { container } = render(
    <CategoryColumn
      column={cc.c.column}
      onRenameSection={(l) => rec("section", l)}
      onRenameTab={(l) => rec("tab", l)}
      onRenameModule={(m, l) => rec("module", m.key, l)}
      onToggleModuleVisibility={(m, cur) => rec("toggle", m.key, cur)}
    />,
  );
  const shots = [container.innerHTML];
  const pencil = container.querySelector('button[title="ערוך שם קטגוריה"]');
  if (cc.c.section && pencil) {
    fireEvent.click(pencil);
    shots.push(container.innerHTML);
    finish(container, cc.c.section, cc.c.sectionText);
    shots.push(container.innerHTML);
  }
  const card = container.querySelectorAll("[data-card]")[cc.c.moduleIndex];
  if (card) {
    const act = cc.c.moduleAct === "toggle" ? "toggle" : "rename";
    fireEvent.click(card.querySelector(`[data-act="${act}"]`) as Element);
    shots.push(container.innerHTML);
    if (act === "rename") {
      finish(container, cc.c.moduleAct, cc.c.moduleText);
      shots.push(container.innerHTML);
    }
  }
  const state = JSON.stringify({ shots, log: cc.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 16);
}

describe("CategoryColumn characterization", () => {
  it("keeps the same DOM and callbacks for 200 seeded flows", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + digestOf(seed));
    }
    expect(digests).toMatchSnapshot();
  });
});
