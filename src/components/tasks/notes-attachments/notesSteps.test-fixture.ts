/** Seeded user actions on the notes-with-attachments field: type, attach, paste, drop, open and remove. */
import { act, fireEvent } from "@testing-library/react";
import { files } from "./notesFiles.test-fixture";
import { pick } from "./notesWorld.test-fixture";

type R = () => number;

function all(root: HTMLElement, selector: string): Array<HTMLElement> {
  return Array.from(root.querySelectorAll<HTMLElement>(selector));
}

/** Lets uploads, signed URLs and state updates land. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 8; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const notesArea = (root: HTMLElement) =>
  all(root, "textarea:not([data-file-paste])");
const pasteArea = (root: HTMLElement) => all(root, "textarea[data-file-paste]");
const dropZones = (root: HTMLElement) =>
  all(root, "div").filter(
    (d) =>
      d.className.includes("border") && d.querySelector("input[type=file]"),
  );

/** Acts on one seeded element; the outcome carries what the act reports (e.g. whether the event's default ran). */
function one(
  r: R,
  list: Array<HTMLElement>,
  act: (el: HTMLElement) => unknown,
) {
  if (list.length === 0) {
    return "none";
  }
  return `ok:${String(act(pick(r, list)))}`;
}

const ACTIONS: Array<[string, (root: HTMLElement, r: R) => string]> = [
  [
    "type",
    (root, r) =>
      one(r, notesArea(root), (el) =>
        fireEvent.change(el, {
          target: { value: pick(r, ["", "שלום", "a\nb"]) },
        }),
      ),
  ],
  [
    "pick",
    (root, r) =>
      one(r, all(root, "input[type=file]"), (el) =>
        fireEvent.change(el, { target: { files: files(r) } }),
      ),
  ],
  [
    "pickNone",
    (root, r) =>
      one(r, all(root, "input[type=file]"), (el) =>
        fireEvent.change(el, { target: { files: [] } }),
      ),
  ],
  [
    "drop",
    (root, r) =>
      one(r, dropZones(root), (el) =>
        fireEvent.drop(el, { dataTransfer: { files: files(r), items: [] } }),
      ),
  ],
  [
    "dragOver",
    (root, r) => one(r, dropZones(root), (el) => fireEvent.dragOver(el)),
  ],
  [
    "dragLeave",
    (root, r) => one(r, dropZones(root), (el) => fireEvent.dragLeave(el)),
  ],
  [
    "pasteNotes",
    (root, r) =>
      one(r, notesArea(root), (el) =>
        fireEvent.paste(el, {
          clipboardData: { items: [], files: r() < 0.3 ? [] : files(r) },
        }),
      ),
  ],
  [
    "pasteField",
    (root, r) =>
      one(r, pasteArea(root), (el) => {
        (el as HTMLTextAreaElement).value = "pasted text";
        const ran = fireEvent.paste(el, {
          clipboardData: { items: [], files: r() < 0.3 ? [] : files(r) },
        });
        return `${ran}:${(el as HTMLTextAreaElement).value}`;
      }),
  ],
  [
    "pastePage",
    (_root, r) => {
      const ran = fireEvent.paste(document.body, {
        clipboardData: { items: [], files: r() < 0.3 ? [] : files(r) },
      });
      return `ok:${ran}`;
    },
  ],
  [
    "input",
    (root, r) =>
      one(r, pasteArea(root), (el) => {
        fireEvent.input(el, { target: { value: "typed" } });
        return (el as HTMLTextAreaElement).value;
      }),
  ],
  [
    "hover",
    (root, r) =>
      one(r, all(root, "div[data-file-paste]"), (el) =>
        fireEvent.mouseEnter(el),
      ),
  ],
  [
    "attachButton",
    (root, r) =>
      one(
        r,
        all(root, "button").filter(
          (b) =>
            b.textContent?.includes("צרף") || b.textContent?.includes("או לחץ"),
        ),
        (el) => {
          fireEvent.mouseDown(el);
          fireEvent.click(el);
        },
      ),
  ],
  [
    "open",
    (root, r) =>
      one(r, all(root, ".group > button:first-child"), (el) =>
        fireEvent.click(el),
      ),
  ],
  [
    "remove",
    (root, r) =>
      one(r, all(root, "button[aria-label='הסר קובץ']"), (el) =>
        fireEvent.click(el),
      ),
  ],
];

/** Runs one seeded action and names it with its outcome. */
export function step(root: HTMLElement, r: R): string {
  const [name, run] = pick(r, ACTIONS);
  return `${name}:${run(root, r)}`;
}
