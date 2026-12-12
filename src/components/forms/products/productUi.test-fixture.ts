/* eslint-disable @typescript-eslint/no-explicit-any -- userEvent instance */
import { act, screen } from "@testing-library/react";
import { pd } from "./productDb.test-fixture";

/** The page HTML without Radix's generated ids. */
export function html(): string {
  return document.body.innerHTML
    .replace(/radix-[^"\s]+/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":r:");
}

/** Lets queued promises, React Query work and renders finish. */
export async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
  }
}

/** Replaces the text of a field when the case sets one. */
async function retype(user: any, name: string, text: string | null) {
  const el = document.querySelector(`[name="${name}"]`);
  if (text === null || !el) {
    return;
  }
  await user.clear(el);
  if (text) {
    await user.type(el, text);
  }
}

/** Clicks the first button with this name when it is there. */
async function click(user: any, name: string | RegExp) {
  const b = screen.queryAllByRole("button", { name })[0];
  if (b && !(b as HTMLButtonElement).disabled) {
    await user.click(b);
    await settle();
  }
}

/** Runs the case's edits and ending, taking shots along the way. */
export async function productFlow(user: any, shots: Array<string>) {
  const c = pd.c;
  await retype(user, "name", c.name);
  await retype(user, "price", c.price);
  await retype(user, "description", c.description);
  const combo = screen.queryAllByRole("combobox")[0];
  if (c.agencyPick !== null && combo) {
    await user.click(combo);
    const options = screen.queryAllByRole("option");
    const target = options[Math.min(c.agencyPick, options.length - 1)];
    await user.click(target);
    await settle();
    // The first click after a Radix select closes is swallowed; spend it here.
    await user.click(screen.getByText("סוכנות (אופציונלי)"));
  }
  if (c.toggle) {
    await user.click(screen.getByRole("switch"));
  }
  await settle();
  shots.push(html());
  if (c.end === "submit") {
    await click(user, /שמור/);
    shots.push(html());
    if (c.again) {
      await click(user, /שמור/);
      shots.push(html());
    }
  } else if (c.end === "cancel") {
    await click(user, "ביטול");
  }
}
