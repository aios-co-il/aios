/** Seeded user actions on the tasks toolbar filters. */
import { fireEvent } from "@testing-library/react";
import { pick } from "./toolbarWorld.test-fixture";

type R = () => number;

function all(selector: string): Array<HTMLElement> {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector));
}

function byText(selector: string, text: string): Array<HTMLElement> {
  return all(selector).filter((b) => b.textContent?.trim() === text);
}

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  const el = pick(r, list);
  const disabled = (el as HTMLButtonElement).disabled ? "disabled" : "ok";
  return `${disabled}:${fireEvent.click(el)}`;
}

const ACTIONS: Array<[string, (r: R) => string]> = [
  ["selectItem", (r) => clickOne(r, all("[data-testid=select-item]"))],
  ["toggle", (r) => clickOne(r, all("[data-testid=pop-trigger] button"))],
  ["close", (r) => clickOne(r, all("[data-testid=pop-close]"))],
  [
    "tab",
    (r) =>
      clickOne(r, [
        ...byText("[data-testid=pop-content] button", "לקוח"),
        ...byText("[data-testid=pop-content] button", "ליד"),
      ]),
  ],
  ["item", (r) => clickOne(r, all("[data-testid=cmd-item]"))],
  ["clear", (r) => clickOne(r, all("button[aria-label='נקה לקוח או ליד']"))],
  ["save", (r) => clickOne(r, byText("button", "שמור"))],
];

/** Runs one seeded action and names it with its outcome. */
export function step(r: R): string {
  const weights = [3, 3, 1, 2, 4, 1, 1];
  let roll = r() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (roll >= weights[i]) {
    roll -= weights[i];
    i++;
  }
  const [name, run] = ACTIONS[i];
  return `${name}:${run(r)}`;
}
