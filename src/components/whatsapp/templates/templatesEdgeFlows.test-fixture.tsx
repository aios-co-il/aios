import {
  type Flow,
  click,
  dialog,
  lit,
  listOf,
  pick,
  row,
  settle,
} from "./templatesFlows.test-fixture";

export const EDGE_FLOWS: Array<Flow> = [
  {
    name: "create edge inputs",
    script: listOf(true),
    steps: async (user) => {
      await click(user, "צור תבנית");
      await user.type(
        dialog().getByPlaceholderText("appointment_reminder"),
        "ok_name",
      );
      const body = dialog().getByPlaceholderText(/שלום/);
      await user.type(body, lit("שלום {{1}} {{1}} סוף }}"));
      await settle();
      await user.clear(body);
      await user.type(body, lit("a {{1}}"));
      await user.type(
        dialog().getByPlaceholderText("AIOS — כאן בשבילך"),
        lit("}}"),
      );
      await settle();
      await user.clear(dialog().getByPlaceholderText("AIOS — כאן בשבילך"));
      await user.type(dialog().getByPlaceholderText("דוד"), "ד");
      await settle();
      await pick(user, 2, "טקסט");
      const header = dialog().getByPlaceholderText("ברוכים הבאים {{1}}");
      await user.type(header, "ק".repeat(70));
      await settle();
      await user.clear(header);
      await user.type(header, lit("{{1}}"));
      await settle();
      await user.type(dialog().getByPlaceholderText("אלי"), "x");
      await user.type(header, lit(" {{2}}"));
      await settle();
    },
  },
  {
    name: "create footer and file reset",
    script: listOf(true),
    steps: async (user) => {
      await click(user, "צור תבנית");
      await user.type(
        dialog().getByPlaceholderText("appointment_reminder"),
        "ok_name",
      );
      await user.type(dialog().getByPlaceholderText(/שלום/), lit("a {{1}}"));
      await settle();
      await user.type(dialog().getByPlaceholderText("דוד"), "ד");
      await user.type(
        dialog().getByPlaceholderText("AIOS — כאן בשבילך"),
        lit("x }}"),
      );
      await pick(user, 2, "תמונה");
      const input = document.querySelector(
        'input[type="file"]',
      ) as HTMLInputElement;
      await user.upload(
        input,
        new File(["abc"], "pic.png", { type: "image/png" }),
      );
      await settle();
      await pick(user, 2, "וידאו");
    },
  },
  {
    name: "send letters only phone",
    script: listOf(true),
    steps: async (user) => {
      await click(user, "שלח", row("tpl_b"));
      await user.type(dialog().getByPlaceholderText("0501234567"), "abc");
      await settle();
    },
  },
];
