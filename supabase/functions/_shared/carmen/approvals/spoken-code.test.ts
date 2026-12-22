import { assertStrictEquals } from "jsr:@std/assert@1";
import {
  approvedCode,
  isSpokenText,
  spokenApprovalCode,
} from "./spoken-code.ts";

Deno.test("spokenApprovalCode reads the code a voice note approves", () => {
  assertStrictEquals(
    spokenApprovalCode("🎤 להכרעת אנשים. כן ל-0518, כן ל-0518."),
    "0518",
  );
  assertStrictEquals(
    spokenApprovalCode(
      "🎤 כן, ל-0518 משלח? אוטומטור, כן, ל-0518 כרמן, כן, ל-0518",
    ),
    "0518",
  );
  assertStrictEquals(spokenApprovalCode("🎤 מאשר 123456"), "123456");
});

Deno.test("spokenApprovalCode refuses anything but one approved code", () => {
  // Typed text keeps the strict pattern.
  assertStrictEquals(spokenApprovalCode("כן ל-0518"), null);
  // Two requests, a rejection, a bare number, a number not approved.
  assertStrictEquals(spokenApprovalCode("🎤 כן ל-0518 וכן ל-4048"), null);
  assertStrictEquals(spokenApprovalCode("🎤 לא, כן ל-0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 אל תאשר 0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 אל לאשר 0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 תאשר 0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 עצור, כן ל-0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 stop כן 0518"), null);
  assertStrictEquals(spokenApprovalCode("🎤 כן ל-0518, תשלח 3 הודעות"), null);
  assertStrictEquals(spokenApprovalCode("🎤 כן 12345"), null);
  // A non-ASCII digit next to the code makes it a longer number.
  assertStrictEquals(spokenApprovalCode("🎤 כן ל-0518٣"), null);
  assertStrictEquals(approvedCode("🎤 כן ל-0518٣"), null);
  assertStrictEquals(spokenApprovalCode("🎤 כן ל-٣0518"), null);
  assertStrictEquals(
    spokenApprovalCode(`🎤 כן 0518 ${"מילה ".repeat(40)}`),
    null,
  );
  assertStrictEquals(spokenApprovalCode(null), null);
});

Deno.test("isSpokenText knows a voice note's transcript", () => {
  assertStrictEquals(isSpokenText("  🎤 כן"), true);
  assertStrictEquals(isSpokenText("כן 🎤"), false);
  assertStrictEquals(isSpokenText(undefined), false);
});

Deno.test("approvedCode reads typed and spoken approvals only", () => {
  assertStrictEquals(approvedCode("כן 0518"), "0518");
  assertStrictEquals(approvedCode("🎤 ok 0518"), "0518");
  assertStrictEquals(approvedCode("🎤 כן ל-0518"), "0518");
  assertStrictEquals(approvedCode("כן 0518 ותשלחי גם דוח"), null);
  assertStrictEquals(approvedCode("אוטומטור, מה המצב?"), null);
});
