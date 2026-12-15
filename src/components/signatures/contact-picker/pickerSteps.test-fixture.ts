/** Seeded user actions for the contact picker's characterization test. */
import { act, fireEvent } from "@testing-library/react";
import { pick, state } from "./pickerWorld.test-fixture";

const SEARCHES = [
  "",
  "  ",
  "דנה",
  "avi",
  "AVI",
  "@beta",
  "050",
  "ליד:",
  "לקוח",
  "מנכל",
  "cfo",
  "zzz",
  " lior ",
];

function click(el: Element | null | undefined): string {
  if (!el) {
    return "none";
  }
  fireEvent.click(el);
  return "ok";
}

/** Plays one seeded action and says what it was. */
export function step(r: () => number): string {
  const kind = r();
  function q(s: string) {
    return document.querySelector(s);
  }
  if (kind < 0.18) {
    return `trigger ${click(q('[data-testid="pop-trigger"] button'))}`;
  }
  if (kind < 0.24) {
    return `close ${click(q('[data-testid="pop-close"]'))}`;
  }
  if (kind < 0.4) {
    const v = pick(r, ["lead", "client"]);
    return `entity ${v} ${click(q(`[data-testid="opt-${v}"]`))}`;
  }
  if (kind < 0.62) {
    const input = q("input");
    const v = pick(r, SEARCHES);
    if (input) {
      fireEvent.change(input, { target: { value: v } });
    }
    return `search ${JSON.stringify(v)} ${input ? "ok" : "none"}`;
  }
  if (kind < 0.85) {
    const options = Array.from(
      document.querySelectorAll('[data-testid="pop-content"] button.w-full'),
    );
    const i = Math.floor(r() * (options.length + 1));
    return `option ${i} ${click(options[i])}`;
  }
  const held = state.held.splice(0);
  act(() => held.forEach((go) => go()));
  return `release ${held.length}`;
}
