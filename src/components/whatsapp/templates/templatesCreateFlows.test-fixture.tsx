import { screen } from "@testing-library/react";
import {
  type Flow,
  type User,
  click,
  dialog,
  lit,
  listOf,
  pick,
  settle,
} from "./templatesFlows.test-fixture";

const CREATE = "meta-whatsapp-templates:create";
const UPLOAD = "meta-whatsapp-templates:upload_media";

/** Opens the create dialog and fills name, body and its examples. */
async function fillBasics(user: User, body: string) {
  await click(user, "צור תבנית");
  await user.type(
    dialog().getByPlaceholderText("appointment_reminder"),
    "My-Tpl 1",
  );
  await user.type(dialog().getByPlaceholderText(/שלום/), lit(body));
  await settle();
  const examples = dialog().queryAllByPlaceholderText(/דוד|01\/08/);
  for (const box of examples) {
    await user.type(box, "ד");
  }
  await settle();
}

/** Picks a media header and attaches a small file of `type`. */
async function attach(user: User, header: string, type: string) {
  await pick(user, 2, header);
  const input = document.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  await user.upload(input, new File(["x".repeat(3000)], "f.bin", { type }));
  await settle();
}

export const CREATE_FLOWS: Array<Flow> = [
  {
    name: "create text header",
    script: { ...listOf(true), [CREATE]: [{ data: { success: true } }] },
    steps: async (user) => {
      await fillBasics(user, "שלום {{1}} נתראה {{2}}");
      await pick(user, 0, "שיווק");
      await pick(user, 1, "English");
      await pick(user, 2, "טקסט");
      await user.type(
        dialog().getByPlaceholderText("ברוכים הבאים {{1}}"),
        lit("היי {{1}}"),
      );
      await settle();
      await user.type(dialog().getByPlaceholderText("אלי"), "רון");
      await user.type(
        dialog().getByPlaceholderText("AIOS — כאן בשבילך"),
        "סוף",
      );
      await user.click(dialog().getByRole("checkbox"));
      await click(user, "שלח לאישור Meta", dialog());
    },
  },
  {
    name: "create invalid inputs",
    script: listOf(true),
    steps: async (user) => {
      await fillBasics(user, "שבור {{x}} ו {{3}}");
      await pick(user, 2, "טקסט");
      await user.type(
        dialog().getByPlaceholderText("ברוכים הבאים {{1}}"),
        lit("רע {{2}} {{a}}"),
      );
      await user.type(
        dialog().getByPlaceholderText("AIOS — כאן בשבילך"),
        lit("x {{1}}"),
      );
      await settle();
      await pick(user, 2, "ללא כותרת");
      await click(user, "ביטול", dialog());
      await click(user, "צור תבנית");
    },
  },
  {
    name: "create media header",
    script: {
      ...listOf(true),
      [UPLOAD]: [
        { data: { success: true, handle: "h1", format: "IMAGE" } },
        { data: { success: true, handle: "h2", format: "VIDEO" } },
        { data: { error: "גדול מדי" } },
        { httpError: { error: "x" } },
      ],
      [CREATE]: [
        { data: { error: "שם תפוס", guidance: "בחרו שם אחר" } },
        { data: {} },
      ],
    },
    steps: async (user) => {
      await fillBasics(user, "בלי משתנים");
      await attach(user, "תמונה", "image/png");
      for (let i = 0; i < 4; i++) {
        await click(user, "שלח לאישור Meta", dialog());
      }
      await attach(user, "PDF / מסמך", "application/pdf");
      await click(user, "שלח לאישור Meta", dialog());
    },
  },
  {
    name: "create http errors",
    script: {
      ...listOf(true),
      [CREATE]: [
        { httpError: { error: "דחוי", guidance: "תקנו" } },
        { httpError: { error: "רק שגיאה" } },
        { httpError: null },
        { throws: "net" },
      ],
    },
    steps: async (user) => {
      await fillBasics(user, "טקסט {{1}}");
      for (let i = 0; i < 4; i++) {
        await click(user, "שלח לאישור Meta", dialog());
      }
      await user.click(screen.getByRole("button", { name: "Close" }));
      await settle();
    },
  },
];
