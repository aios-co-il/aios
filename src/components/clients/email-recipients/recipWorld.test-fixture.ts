/** Seeded recipient options, picks and typing for the email recipients selector's characterization test. */
import { act, fireEvent } from "@testing-library/react";

/** A small seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks one item of `list`. */
export function pick<T>(r: () => number, list: ReadonlyArray<T>): T {
  return list[Math.floor(r() * list.length)];
}

export type Option = { email: string; label: string; icon?: string };

const EMAILS = [
  "dana@x.co",
  " Dana@X.co ",
  "avi@beta.com",
  "AVI@beta.com",
  "",
  "not-an-email",
  "a b@c.d",
  "m@m.il",
  "x@y",
  "team@corp.org",
];
const LABELS = ["דנה", "Avi", "צוות", "משה", "Lior", ""];

/** A seeded list of options, some invalid or duplicated. */
export function seededOptions(r: () => number): Array<Option> {
  const n = Math.floor(r() * 7);
  return Array.from({ length: n }, () => ({
    email: pick(r, EMAILS),
    label: pick(r, LABELS),
    icon: r() < 0.5 ? undefined : pick(r, ["👤", "⭐", ""]),
  }));
}

/** A seeded starting selection. */
export function seededSelection(r: () => number): Array<string> {
  return EMAILS.filter(() => r() < 0.15);
}

const TYPED = [
  "",
  "   ",
  "new@x.co",
  " NEW@X.co ",
  "dana@x.co",
  "bad",
  "a@b",
  "AVI@BETA.COM",
  "q@w.e",
];

function click(el: Element | null | undefined): string {
  if (!el) {
    return "none";
  }
  fireEvent.click(el);
  return "ok";
}

function nth(selector: string, r: () => number): Element | undefined {
  const all = Array.from(document.querySelectorAll(selector));
  return all[Math.floor(r() * (all.length + 1))];
}

/** Plays one seeded action and says what it was; "options" asks the harness for new options. */
export function step(r: () => number, newOptions: () => void): string {
  const kind = r();
  function q(s: string) {
    return document.querySelector(s);
  }
  if (kind < 0.14) {
    return `trigger ${click(q('[data-testid="pop-trigger"] button'))}`;
  }
  if (kind < 0.18) {
    return `close ${click(q('[data-testid="pop-close"]'))}`;
  }
  if (kind < 0.36) {
    return `row ${click(nth('[data-testid="pop-content"] div[role="button"]', r))}`;
  }
  if (kind < 0.42) {
    return `box ${click(nth('[data-testid="pop-content"] button[role="checkbox"]', r))}`;
  }
  if (kind < 0.58) {
    const input = q('input[type="email"]');
    const v = pick(r, TYPED);
    if (input) {
      fireEvent.change(input, { target: { value: v } });
    }
    return `type ${JSON.stringify(v)} ${input ? "ok" : "none"}`;
  }
  if (kind < 0.66) {
    const input = q('input[type="email"]');
    const key = pick(r, ["Enter", "a", "Tab"]);
    if (input) {
      fireEvent.keyDown(input, { key });
    }
    return `key ${key} ${input ? "ok" : "none"}`;
  }
  if (kind < 0.74) {
    const add = q('[data-testid="pop-content"] .border-t button');
    return `add ${click(add)}`;
  }
  if (kind < 0.9) {
    return `remove ${click(nth(".flex-wrap button", r))}`;
  }
  act(() => newOptions());
  return "options";
}
