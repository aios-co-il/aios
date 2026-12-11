import { act, screen, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { TEMPLATES, type TplScript } from "./templates.test-fixture";

/** A user session. */
export type User = ReturnType<typeof userEvent.setup>;

/** One scripted flow through the templates panel. */
export type Flow = {
  name: string;
  script: TplScript;
  confirms?: Array<boolean>;
  steps: (user: User) => Promise<void>;
};

const LIST = "meta-whatsapp-templates:list";

/** A list answer with every template; `manage` lets the user create and delete. */
export function listOf(manage: boolean, truncated = false): TplScript {
  return {
    [LIST]: [
      {
        data: {
          templates: [
            ...TEMPLATES,
            { ...TEMPLATES[0], id: "t", name: "bare", components: undefined },
          ],
          can_manage: manage,
          truncated,
        },
      },
    ],
  };
}

/** Escapes `text` so user-event types its braces literally. */
export function lit(text: string): string {
  return text.replace(/[{[]/g, "$&$&");
}

/** Whether the page still has a request or mutation running; the test sets it. */
export const busy = { now: () => false };

/** The page markup after each settle, so mid-flow states count too. */
export const trace = { html: [] as Array<string> };

/** The page's markup, dialogs included, with React's per-render ids masked. */
export function stableHtml(): string {
  return document.body.innerHTML.replace(/:r[0-9a-z]+:/g, ":id:");
}

/** Lets requests, file reads and React updates finish, then records the page. */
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

/** Clicks the button named `name` within `scope` and settles. */
export async function click(
  user: User,
  name: string,
  scope: Pick<typeof screen, "getByRole"> = screen,
) {
  await user.click(scope.getByRole("button", { name }));
  await settle();
}

/** The table row of the template called `name`. */
export function row(name: string) {
  return within(screen.getByText(name).closest("tr") as HTMLElement);
}

/** The open dialog. */
export function dialog() {
  return within(screen.getByRole("dialog"));
}

/** Picks `option` in the dialog's `index`-th select. */
export async function pick(user: User, index: number, option: string) {
  await user.click(dialog().getAllByRole("combobox")[index]);
  await user.click(await screen.findByRole("option", { name: option }));
  await settle();
}

export const LIST_FLOWS: Array<Flow> = [
  {
    name: "list manage truncated",
    script: listOf(true, true),
    steps: async () => {},
  },
  { name: "list read only", script: listOf(false), steps: async () => {} },
  {
    name: "empty",
    script: { [LIST]: [{ data: {} }] },
    steps: async () => {},
  },
  {
    name: "list data error",
    script: {
      [LIST]: [{ data: { error: "אין גישה", guidance: "חברו מחדש" } }],
    },
    steps: async () => {},
  },
  {
    name: "list http payload",
    script: { [LIST]: [{ httpError: { error: "bad token", guidance: "g" } }] },
    steps: async () => {},
  },
  {
    name: "list http no json",
    script: { [LIST]: [{ httpError: null }] },
    steps: async () => {},
  },
  {
    name: "list throws then refresh",
    script: {
      [LIST]: [
        { throws: "net" },
        { data: { templates: TEMPLATES.slice(0, 2) } },
      ],
    },
    steps: (user) => click(user, "רענן"),
  },
  {
    name: "delete",
    script: {
      ...listOf(true),
      "meta-whatsapp-templates:delete": [
        { data: { success: true } },
        { data: { error: "בשימוש" } },
        { data: {} },
        { httpError: { error: "x" } },
      ],
    },
    confirms: [true, false, true, true, true],
    steps: async (user) => {
      for (const name of ["tpl_a", "tpl_b", "tpl_m", "tpl_n", "tpl_o"]) {
        await user.click(row(name).getAllByRole("button")[1]);
        await settle();
      }
    },
  },
];
