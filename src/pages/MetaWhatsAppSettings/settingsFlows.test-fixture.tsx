import { act, screen, within } from "@testing-library/react";
import { scrubSupabaseFunctionHosts } from "@/test/scrubSupabaseHosts";
import type userEvent from "@testing-library/user-event";
import { LINES } from "./settingsData.test-fixture";
import type { SettingsScript } from "./settings.test-fixture";

/** A user session. */
export type User = ReturnType<typeof userEvent.setup>;

/** Who is signed in for a flow; `null` leaves the id unset. */
export type Who = { tenantId: string | null; userId: string | null };

/** One scripted flow through the settings page. */
export type Flow = {
  name: string;
  script: SettingsScript;
  who?: Who;
  embedded?: boolean;
  confirms?: Array<boolean>;
  steps: (user: User) => Promise<void>;
};

/** Whether the page still has a request or mutation running; the test sets it. */
export const busy = { now: () => false };

/** The page markup after each settle, so mid-flow states count too. */
export const trace = { html: [] as Array<string> };

/** The page's markup with React's per-render ids masked, and which field has focus. */
export function stableHtml(): string {
  const html = scrubSupabaseFunctionHosts(
    document.body.innerHTML.replace(/:r[0-9a-z]+:/g, ":id:"),
  );
  return `${html}|focus:${document.activeElement?.id ?? ""}`;
}

/** Lets requests and React updates finish, then records the page. */
export async function settle() {
  let quiet = 0;
  for (let i = 0; i < 400 && quiet < 3; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    quiet = busy.now() ? 0 : quiet + 1;
  }
  trace.html.push(stableHtml());
}

/** Waits `ms` of real time (for the page's own timers), then settles. */
export async function wait(ms: number) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
  await settle();
}

/** Clicks the button named `name` and settles. */
export async function click(user: User, name: string | RegExp) {
  await user.click(screen.getByRole("button", { name }));
  await settle();
}

/** Types `text` into the field labelled `label`, after clearing it. */
export async function fill(user: User, label: string | RegExp, text: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  if (text) {
    await user.type(field, text);
  }
  await settle();
}

/** Chooses the direct Meta route so its cards show. */
export async function meta(user: User) {
  await user.click(screen.getByLabelText(/חיבור ישיר למטא/));
  await settle();
}

/** Posts a window message as if from `origin`. */
export async function post(data: unknown, origin = "https://www.facebook.com") {
  await act(async () => {
    window.dispatchEvent(new MessageEvent("message", { data, origin }));
  });
  await settle();
}

/** The element with `id`; fails the flow when it is missing. */
export function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`no #${id}`);
  }
  return element;
}

/** The base script: every line, default config. */
export const WITH_LINES = { lines: LINES };

/** Flows over the page shell: loading, errors, navigation and the webhook. */
export const SHELL_FLOWS: Array<Flow> = [
  { name: "kapso default, no lines", script: {}, steps: async () => {} },
  {
    name: "no tenant",
    script: {},
    who: { tenantId: null, userId: "u-1" },
    steps: async () => {},
  },
  {
    name: "no user",
    script: WITH_LINES,
    who: { tenantId: "t-1", userId: null },
    steps: async (user) => meta(user),
  },
  {
    name: "embedded with lines",
    script: WITH_LINES,
    embedded: true,
    steps: async (user) => meta(user),
  },
  {
    name: "config error and lines",
    script: {
      ...WITH_LINES,
      auth: { config: [{ httpError: { error: "not set", code: "x" } }] },
    },
    steps: async (user) => meta(user),
  },
  {
    name: "lines error",
    script: { lines: { error: "db down" } },
    steps: async () => {},
  },
  {
    name: "back and copy",
    script: {},
    steps: async (user) => {
      await click(user, /חזרה לאינטגרציות/);
      const input = screen.getByDisplayValue(/meta-whatsapp-webhook/);
      await user.click(
        within(input.parentElement as HTMLElement).getByRole("button"),
      );
      await settle();
    },
  },
];
