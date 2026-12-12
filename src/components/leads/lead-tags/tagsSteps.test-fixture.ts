/** Seeded user actions on the lead tag selector and badges. */
import { fireEvent } from "@testing-library/react";
import { pick, state } from "./tagsWorld.test-fixture";

type R = () => number;

function all(selector: string): Array<HTMLElement> {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector));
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
  ["toggle", (r) => clickOne(r, all("button[title='תגיות']"))],
  ["close", (r) => clickOne(r, all("[data-testid=pop-close]"))],
  [
    "search",
    (r) => {
      const input = document.body.querySelector("input");
      if (!input) {
        return "none";
      }
      fireEvent.change(input, {
        target: { value: pick(r, ["", "vip", "VIP", "ח", "zz", " "]) },
      });
      return "ok";
    },
  ],
  ["tag", (r) => clickOne(r, all("[data-testid=pop-content] .cursor-pointer"))],
  [
    "manage",
    (r) =>
      clickOne(
        r,
        all("button").filter((b) => b.textContent?.includes("ניהול תגיות")),
      ),
  ],
  ["managerClose", (r) => clickOne(r, all("[data-testid=manager-close]"))],
  ["remove", (r) => clickOne(r, all("[data-testid=badges-editable] button"))],
  [
    "release",
    () => {
      const held = state.held.splice(0);
      held.forEach((resolve) => resolve());
      return String(held.length);
    },
  ],
];

/** Runs one seeded action and names it with its outcome. */
export function step(r: R): string {
  const weights = [3, 1, 2, 5, 1, 1, 3, 2];
  let roll = r() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (roll >= weights[i]) {
    roll -= weights[i];
    i++;
  }
  const [name, run] = ACTIONS[i];
  return `${name}:${run(r)}`;
}
