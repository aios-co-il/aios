// Characterization of editing a concept or a script page on the board: what is rendered, typed,
// saved and cancelled. The digest pins 300 seeded flows, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { expect, test } from "vitest";
import { PageEditForm } from "./PageEditForm";
import type { PageDraft } from "./pageEdit";

const DIGEST =
  "8e82a2a3d8d441a6762dda931c367a1f73d3c4d514fba924861679822e6bbc4b";
const TEXTS = [
  "",
  "קצר",
  "כרמן מנהלת את השיווק של העסק שלך מסביב לשעון בלי הפסקה ובלי עייפות",
  "one two three four five six seven eight nine ten eleven twelve",
];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T,>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[(state >>> 16) % list.length];
  };
}

function draftOf(pick: ReturnType<typeof rng>): PageDraft {
  if (pick([true, false])) {
    return { kind: "concept", text: pick(TEXTS) };
  }
  let at = 0;
  return {
    kind: "script",
    beats: Array.from({ length: pick([0, 1, 2, 3]) }, () => {
      const start = at;
      at += pick([1, 2, 4]);
      return {
        start_s: start,
        end_s: at,
        narration: pick(TEXTS),
        on_screen: pick(TEXTS),
        visual: pick(TEXTS),
      };
    }),
  };
}

function html(container: HTMLElement) {
  return container.innerHTML.replace(/:r[0-9a-z]+:/g, ":id:");
}

function runSeed(seed: number) {
  const pick = rng(seed);
  const events: Array<unknown> = [];
  const { container } = render(
    <PageEditForm
      initial={draftOf(pick)}
      saving={pick([false, false, true])}
      onCancel={() => events.push("cancel")}
      onSave={(draft) => events.push(["save", draft])}
    />,
  );
  const steps: Array<unknown> = [html(container)];
  for (let step = 0; step < pick([1, 3, 6]); step++) {
    const areas = [...container.querySelectorAll("textarea")];
    const buttons = [...container.querySelectorAll("button")];
    const action = pick(["type", "type", "key", "click", "submit"]);
    if (action === "type" && areas.length) {
      fireEvent.change(pick(areas), { target: { value: pick(TEXTS) } });
    } else if (action === "key" && areas.length) {
      fireEvent.keyDown(pick(areas), {
        key: pick(["Escape", "Enter", "a"]),
        metaKey: pick([true, false]),
        ctrlKey: pick([true, false]),
      });
    } else if (action === "click" && buttons.length) {
      fireEvent.click(pick(buttons));
    } else if (action === "submit") {
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    }
    steps.push(action, html(container), events.length);
  }
  cleanup();
  return { steps, events };
}

test("page editing stays the same over 300 seeded flows", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 300; seed++) {
    hash.update(JSON.stringify(runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
