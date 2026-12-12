/** Seeded user actions on the lead signature panel. */
import { act, fireEvent } from "@testing-library/react";
import { pick, state } from "./panelWorld.test-fixture";

type R = () => number;

function all(selector: string): Array<HTMLElement> {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector));
}

function byText(text: string): Array<HTMLElement> {
  return all("button").filter((b) => b.textContent?.includes(text));
}

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  const el = pick(r, list);
  return `${(el as HTMLButtonElement).disabled ? "disabled" : "ok"}:${fireEvent.click(el)}`;
}

/** Lets queries, uploads and inserts land. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const textInputs = () => all("input:not([type=file])");

const ACTIONS: Array<[string, (r: R) => string]> = [
  [
    "title",
    (r) => {
      const inputs = textInputs();
      if (inputs.length === 0) {
        return "none";
      }
      fireEvent.change(pick(r, inputs), {
        target: { value: pick(r, ["", "  ", "חוזה שירות ", "x"]) },
      });
      return "ok";
    },
  ],
  [
    "file",
    (r) => {
      const input =
        document.body.querySelector<HTMLInputElement>("input[type=file]");
      if (!input) {
        return "none";
      }
      const files =
        r() < 0.2
          ? []
          : [
              new File(["%PDF"], pick(r, ["חוזה סופי.pdf", "scan.PNG"]), {
                type: "application/pdf",
              }),
            ];
      fireEvent.change(input, { target: { files } });
      return "ok";
    },
  ],
  ["save", (r) => clickOne(r, byText("שמור מסמך"))],
  ["pickDoc", (r) => clickOne(r, all("[data-testid=select-item]"))],
  ["send", (r) => clickOne(r, byText("שלח לחתימה"))],
  ["dialogSent", (r) => clickOne(r, all("[data-testid=dialog-sent]"))],
  ["dialogClose", (r) => clickOne(r, all("[data-testid=dialog-close]"))],
  ["download", (r) => clickOne(r, all("button[title='הורד PDF חתום']"))],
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
  const weights = [3, 2, 3, 3, 2, 1, 1, 1, 2];
  let roll = r() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (roll >= weights[i]) {
    roll -= weights[i];
    i++;
  }
  const [name, run] = ACTIONS[i];
  return `${name}:${run(r)}`;
}
