import {
  type Flow,
  click,
  dialog,
  listOf,
  row,
  settle,
} from "./templatesFlows.test-fixture";

const SEND = "send-meta-whatsapp-message:send";

export const SEND_FLOWS: Array<Flow> = [
  {
    name: "send with values",
    script: { ...listOf(true), [SEND]: [{ data: { success: true } }] },
    steps: async (user) => {
      await click(user, "שלח", row("tpl_a"));
      await user.type(dialog().getByPlaceholderText("0501234567"), "050-1");
      await settle();
      const [, first, second] = dialog().getAllByRole("textbox");
      await user.type(first, "דנה");
      await settle();
      await user.type(second, "מחר");
      await click(user, "שלח תבנית", dialog());
    },
  },
  {
    name: "send failures",
    script: {
      ...listOf(true),
      [SEND]: [{ data: { error: "חסום" } }, { data: {} }, { throws: "net" }],
    },
    steps: async (user) => {
      await click(user, "שלח", row("tpl_d"));
      const boxes = dialog().getAllByRole("textbox");
      for (const box of boxes) {
        await user.type(box, "1");
      }
      for (let i = 0; i < 3; i++) {
        await click(user, "שלח תבנית", dialog());
      }
      await click(user, "ביטול", dialog());
      await click(user, "שלח", row("tpl_b"));
      await user.type(dialog().getByPlaceholderText("0501234567"), "abc");
      await settle();
      await user.keyboard("{Escape}");
      await settle();
      await click(user, "שלח", row("tpl_b"));
    },
  },
  {
    name: "send http error",
    script: { ...listOf(false), [SEND]: [{ httpError: { error: "x" } }] },
    steps: async (user) => {
      await click(user, "שלח", row("tpl_e"));
      for (const box of dialog().getAllByRole("textbox")) {
        await user.type(box, "7");
      }
      await click(user, "שלח תבנית", dialog());
    },
  },
];
