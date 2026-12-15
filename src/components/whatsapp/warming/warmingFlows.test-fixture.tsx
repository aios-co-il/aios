import { act, screen } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import type { MetaWhatsAppWarming } from "../MetaWhatsAppWarming";
import { CAMPAIGNS, type WarmScript } from "./warming.test-fixture";

/** The user flows the warming panel's characterization test runs. */
export type User = ReturnType<typeof userEvent.setup>;

export type Flow = {
  name: string;
  props?: Partial<Parameters<typeof MetaWhatsAppWarming>[0]>;
  script: WarmScript;
  steps: (user: User) => Promise<void>;
};

export const LIST = { list_campaigns: [{ data: { campaigns: CAMPAIGNS } }] };
export const DRAFT = {
  data: { campaign: { id: "draft-123456789" }, recipient_count: 2 },
};
export const PHRASE = "אני מאשר שליחת חימום";

/** Clicks the button named `name` and lets queries settle. */
export async function click(user: User, name: RegExp | string) {
  await user.click(screen.getByRole("button", { name }));
  await settle();
}

/** Lets pending promises and React updates finish. */
export async function settle() {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((r) => setImmediate(r));
    });
  }
}

/** Creates a draft and fills the confirmation as the flow says. */
export async function draftAndConfirm(
  user: User,
  phrase: string,
  count: string,
) {
  await click(user, "צור טיוטה (בלי לשלוח)");
  await user.click(screen.getByLabelText(/אני מבין/));
  await user.type(screen.getAllByRole("textbox").at(-1) as HTMLElement, phrase);
  const countBox = screen.getByRole("spinbutton");
  await user.clear(countBox);
  await user.type(countBox, count);
  await settle();
}

export const BASIC_FLOWS: Array<Flow> = [
  { name: "empty list", script: {}, steps: async () => {} },
  {
    name: "props and list",
    props: { displayPhone: "+972 77 1", qualityRating: "GREEN" },
    script: LIST,
    steps: async () => {},
  },
  {
    name: "auto reply on",
    props: { initialAutoReplyEnabled: true, initialThanksText: "שלום" },
    script: { configure_auto_reply: [{ data: {} }] },
    steps: async (user) => {
      await user.click(screen.getByLabelText(/כשמישהו כותב/));
      await user.type(screen.getAllByRole("textbox")[0], " עוד");
      await click(user, "שמור תגובה אוטומטית");
    },
  },
  {
    name: "auto reply error",
    script: { configure_auto_reply: [{ data: { error: "bad" } }] },
    steps: (user) => click(user, "שמור תגובה אוטומטית"),
  },
  {
    name: "template note then error",
    script: {
      ensure_optin_template: [
        { data: { note: "קיימת" } },
        { data: {} },
        { data: null, error: new Error("http") },
        { throws: "net" },
      ],
    },
    steps: async (user) => {
      for (let i = 0; i < 4; i++) {
        await click(user, "צור/בדוק תבנית אישור");
      }
    },
  },
  {
    name: "preview default",
    script: { preview_audience: [{ data: { count: 5 } }, { data: {} }] },
    steps: async (user) => {
      await click(user, "תצוגה מקדימה");
      await click(user, "תצוגה מקדימה");
    },
  },
  {
    name: "manual audience",
    script: {
      preview_audience: [{ data: { count: 2 } }],
      create_campaign: [DRAFT],
    },
    steps: async (user) => {
      await user.click(screen.getByRole("combobox"));
      await user.click(
        await screen.findByRole("option", { name: "רשימת מספרים ידנית" }),
      );
      await user.type(
        screen.getByPlaceholderText("מספר בכל שורה"),
        "0501, 0502{enter}{enter}0503",
      );
      await user.clear(screen.getAllByRole("textbox")[1]);
      await user.type(screen.getAllByRole("textbox")[1], "שם");
      await click(user, "תצוגה מקדימה");
      await click(user, "צור טיוטה (בלי לשלוח)");
    },
  },
  {
    name: "create error",
    script: {
      create_campaign: [{ throws: "boom" }],
      preview_audience: [{ throws: "x" }],
    },
    steps: async (user) => {
      await click(user, "תצוגה מקדימה");
      await click(user, "צור טיוטה (בלי לשלוח)");
    },
  },
];
