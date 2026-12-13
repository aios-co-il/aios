/** Seeded user actions on the share-summary dialog, ending in one or more sends. */
import { act, fireEvent } from "@testing-library/react";
import { pick } from "./shareWorld.test-fixture";

type R = () => number;

function all(selector: string): Array<HTMLElement> {
  return Array.from(document.body.querySelectorAll<HTMLElement>(selector));
}

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  fireEvent.click(pick(r, list));
  return "ok";
}

function clickNth(list: Array<HTMLElement>, n: number): string {
  if (list.length <= n) {
    return "none";
  }
  fireEvent.click(list[n]);
  return "ok";
}

function typeInto(r: R, selector: string, values: Array<string>): string {
  const input = document.body.querySelector<HTMLInputElement>(selector);
  if (!input) {
    return "none";
  }
  fireEvent.change(input, { target: { value: pick(r, values) } });
  return "ok";
}

/** Lets fetches, file reads and query results land. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 12; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const ACTIONS: Array<[string, (r: R) => string]> = [
  ["checkbox", (r) => clickOne(r, all("button[role=checkbox]"))],
  ["radio", (r) => clickOne(r, all("button[role=radio]"))],
  ["emailOn", () => clickNth(all("button[role=checkbox]"), 1)],
  ["emailOn", () => clickNth(all("button[role=checkbox]"), 1)],
  ["gmail", () => clickNth(all("button[role=radio]"), 1)],
  ["waToggle", () => clickNth(all("button[role=checkbox]"), 0)],
  ["email", (r) => typeInto(r, "#summary-email", ["a@b.co", "x@y.org"])],
  ["group", (r) => clickOne(r, all("[data-testid=group-option]"))],
  [
    "version",
    (r) =>
      clickOne(r, all("[data-testid^=version-], [data-testid=link-toggle]")),
  ],
  [
    "phone",
    (r) => typeInto(r, "#summary-direct-phone", ["", "0529999999", "054"]),
  ],
  ["email", (r) => typeInto(r, "#summary-email", ["", "a@b.co", "x@y.org"])],
  [
    "message",
    (r) =>
      typeInto(r, "#summary-message-text", ["", "  שלום  ", "הערה *חשובה*"]),
  ],
];

/** Runs one seeded edit and names it with its outcome. */
export function edit(r: R): string {
  const [name, act] = pick(r, ACTIONS);
  return `${name}:${act(r)}`;
}

/** Clicks the send button, if it is there. */
export function send(): string {
  const button = all("button").find((b) =>
    b.textContent?.includes("שלח סיכום"),
  );
  if (!button) {
    return "send:none";
  }
  fireEvent.click(button);
  return `send:${(button as HTMLButtonElement).disabled}`;
}
