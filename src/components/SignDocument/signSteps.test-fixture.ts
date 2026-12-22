/** Seeded signer actions on the signing page. */
import { fireEvent } from "@testing-library/react";
import { pick } from "./signRng.test-fixture";

type R = () => number;

function all(selector: string): Array<HTMLElement> {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector));
}

function buttonsWith(text: string): Array<HTMLElement> {
  return all("button").filter((b) => b.textContent?.includes(text));
}

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  const el = pick(r, list);
  const disabled = (el as HTMLButtonElement).disabled ? "disabled" : "ok";
  return `${disabled}:${fireEvent.click(el)}`;
}

const VALUES = ["", "abc", "0501234567", "a@b.co", "12.5", "123456782", "x\ny"];
function fields() {
  return all("input:not([id^=stamp]), textarea");
}

const ACTIONS: Array<[string, (r: R) => string]> = [
  [
    "fill",
    (r) => {
      const list = fields();
      if (list.length === 0) {
        return "none";
      }
      fireEvent.change(pick(r, list), { target: { value: pick(r, VALUES) } });
      return "ok";
    },
  ],
  [
    "enter",
    (r) => {
      const list = fields();
      if (list.length === 0) {
        return "none";
      }
      const mod = pick(r, [{}, { ctrlKey: true }, { key: "a" }]);
      return String(fireEvent.keyDown(pick(r, list), { key: "Enter", ...mod }));
    },
  ],
  [
    "focus",
    (r) => {
      const list = fields();
      return list.length === 0
        ? "none"
        : String(fireEvent.focus(pick(r, list)));
    },
  ],
  [
    "openSig",
    (r) =>
      clickOne(r, [
        ...all("button[aria-label^='פתח']"),
        ...buttonsWith("חתימה").filter((b) => b.dataset.sigFill),
      ]),
  ],
  ["draw", (r) => clickOne(r, all("[data-testid=canvas-draw]"))],
  ["clearSig", (r) => clickOne(r, buttonsWith("נקה חתימה"))],
  [
    "stamp",
    (r) => {
      const list = all("input[id^=stamp]");
      if (list.length === 0) {
        return "none";
      }
      fireEvent.change(pick(r, list), {
        target: { value: pick(r, ["", "אקמה", "51-4a", " "]) },
      });
      return "ok";
    },
  ],
  ["save", (r) => clickOne(r, buttonsWith("אישור והוספה"))],
  ["dialogClose", (r) => clickOne(r, all("[data-testid=dialog-close]"))],
  ["dateSet", (r) => clickOne(r, all("[data-testid=date-set]"))],
  ["dateCommit", (r) => clickOne(r, all("[data-testid=date-commit]"))],
  [
    "next",
    (r) =>
      clickOne(r, [
        ...buttonsWith("קח אותי"),
        ...buttonsWith("כל השדות מולאו"),
      ]),
  ],
  ["missing", (r) => clickOne(r, all(".sticky .flex-wrap.gap-1\\.5 button"))],
  [
    "page",
    (r) =>
      clickOne(
        r,
        all("[data-testid^=page-]").filter((b) => b.tagName === "BUTTON"),
      ),
  ],
  [
    "sign",
    (r) =>
      clickOne(
        r,
        all("button").filter((b) =>
          /^(חתום|חותם...)$/.test(b.textContent?.trim() ?? ""),
        ),
      ),
  ],
  ["decline", (r) => clickOne(r, buttonsWith("סירוב"))],
];

/** Runs one seeded action and names it with its outcome. */
export function step(r: R): string {
  const weights = [10, 4, 2, 8, 8, 2, 5, 8, 2, 4, 2, 4, 4, 2, 4, 1];
  let roll = r() * weights.reduce((a, b) => a + b, 0);
  let i = 0;
  while (roll >= weights[i]) {
    roll -= weights[i];
    i++;
  }
  const [name, run] = ACTIONS[i];
  return `${name}:${run(r)}`;
}
