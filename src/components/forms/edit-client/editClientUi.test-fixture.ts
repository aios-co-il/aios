/* eslint-disable @typescript-eslint/no-explicit-any -- userEvent instance */
import { act, screen } from "@testing-library/react";
import { ec } from "./editClientDb.test-fixture";

/**
 * The page HTML without generated ids: Radix's, React's and react-day-picker's
 * global counter, which depends on how often earlier flows mounted a calendar.
 */
export function html(): string {
  return document.body.innerHTML
    .replace(/radix-[^"\s]+/g, "radix-id")
    .replace(/react-day-picker-\d+/g, "react-day-picker-id")
    .replace(/:r[0-9a-z]+:/g, ":r:");
}

/**
 * Lets queued promises, React Query work and renders finish: at least four
 * ticks, then more until the page stops changing, so a slow CI runner sees the
 * same page as a fast one.
 */
export async function settle() {
  let last = "";
  let still = 0;
  for (let i = 0; i < 200 && (i < 4 || still < 2); i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    const now = document.body.innerHTML;
    still = now === last ? still + 1 : 0;
    last = now;
  }
}

/** Clicks an element when it is there and enabled. */
export async function clickEl(user: any, el: Element | null | undefined) {
  if (el && !(el as HTMLButtonElement).disabled) {
    await user.click(el);
    await settle();
    return true;
  }
  return false;
}

/** The first button with this accessible name. */
export function button(name: string | RegExp) {
  return screen.queryAllByRole("button", { name })[0];
}

/** Opens the select at `combo` and picks option `index` when both exist. */
export async function choose(user: any, combo: number, index: number) {
  const trigger = screen.queryAllByRole("combobox")[combo];
  if (!trigger || (trigger as HTMLButtonElement).disabled) {
    return;
  }
  await user.click(trigger);
  const options = screen
    .queryAllByRole("option")
    .filter((o) => o.getAttribute("aria-disabled") !== "true");
  const target = options[Math.min(index, options.length - 1)];
  if (target) {
    await user.click(target);
  } else {
    await user.keyboard("{Escape}");
  }
  await settle();
}

/** Replaces the text of an input or textarea. */
export async function retype(user: any, el: Element | null, text: string) {
  if (!el || (el as HTMLInputElement).disabled) {
    return;
  }
  await user.clear(el);
  if (text) {
    await user.type(el, text);
  }
}

/** The additional-contacts steps of the case. */
async function contactSteps(user: any) {
  const kind = ec.c.act.contact;
  if (kind === "delete") {
    const trash = document.querySelector('button [class*="lucide-trash"]');
    await clickEl(user, trash?.closest("button"));
    return;
  }
  if (!kind || !(await clickEl(user, button(/הוסף איש קשר/)))) {
    return;
  }
  if (kind === "add") {
    await user.type(screen.getByPlaceholderText("שם *"), "נוי");
    await user.type(screen.getByPlaceholderText("תפקיד"), "רכש");
    await user.type(screen.getByPlaceholderText("אימייל"), "n@x.co");
  }
  await clickEl(user, button(kind === "cancel" ? /^ביטול$/ : /^הוסף$/));
}

/** The assigned-campaigners steps of the case. */
async function campaignerSteps(user: any) {
  const kind = ec.c.act.campaigner;
  if (kind === "remove") {
    const x = document.querySelector('[class*="lucide-x"]');
    await clickEl(user, x?.closest("button"));
  } else if (kind === "pay" || kind === "pay-same") {
    const inputs = screen.queryAllByPlaceholderText("עלות");
    const input = kind === "pay" ? inputs[0] : inputs[inputs.length - 1];
    if (input) {
      if (kind === "pay") {
        await retype(user, input, "450");
      } else {
        await user.click(input);
      }
      await user.tab();
      await settle();
    }
  } else if (kind === "assign") {
    await clickEl(user, button("fake-assign"));
  }
}

/** Runs the details-tab steps of the case, taking shots along the way. */
export async function detailsFlow(user: any, shots: Array<string>) {
  const a = ec.c.act;
  for (const [name, text] of a.edits) {
    await retype(user, document.querySelector(`[name="${name}"]`), text);
  }
  for (const [combo, index] of a.picks) {
    await choose(user, combo, index);
  }
  const boxes = screen.queryAllByRole("checkbox");
  for (const i of a.services) {
    await clickEl(user, boxes[i]);
  }
  if (a.toggleSeo) {
    await clickEl(user, boxes[7]);
  }
  await settle();
  shots.push(html());
  await contactSteps(user);
  await campaignerSteps(user);
  shots.push(html());
  if (a.submit === "save") {
    await clickEl(user, button("שמור שינויים"));
    shots.push(html());
  } else if (a.submit === "cancel") {
    const all = screen.queryAllByRole("button", { name: /^ביטול$/ });
    await clickEl(user, all[all.length - 1]);
  }
}
