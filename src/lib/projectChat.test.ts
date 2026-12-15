import { expect, test } from "vitest";
import {
  handOffView,
  projectInFocus,
  projectOf,
  withoutProjectHeader,
} from "./projectChat";

const LILO = { label: "לילו", emoji: "🐙" };
const SENT = "🐙 העברתי ל-לילו ✅ התשובה תגיע לכאן.";

test("projectOf reads a reply's project, and none for Carmen's own", () => {
  expect(projectOf({ project_label: "לילו", project_emoji: "🐙" })).toEqual(
    LILO,
  );
  expect(projectOf({ project_label: "לילו" }, "🐙 *לילו*\nמחר פנוי")).toEqual(
    LILO,
  );
  expect(projectOf({ project_label: "PA" }, "שלום")).toEqual({
    label: "PA",
    emoji: "🤖",
  });
  expect(projectOf({ attachments: [] })).toBeUndefined();
  expect(projectOf(null)).toBeUndefined();
});

test("withoutProjectHeader reads a label with an asterisk", () => {
  expect(
    withoutProjectHeader("🧭 *R*D*\nבוצע", { label: "R*D", emoji: "🧭" }),
  ).toBe("בוצע");
});

test("withoutProjectHeader drops only that project's header line", () => {
  expect(withoutProjectHeader("🐙 *לילו*\nמחר פנוי", LILO)).toBe("מחר פנוי");
  expect(withoutProjectHeader("📣 *שיווק*\nטקסט", LILO)).toBe(
    "📣 *שיווק*\nטקסט",
  );
  expect(withoutProjectHeader("🐙 *לילו*\nמחר פנוי", undefined)).toBe(
    "🐙 *לילו*\nמחר פנוי",
  );
});

test("projectInFocus follows the latest answer", () => {
  const user = { role: "user", content: "מה בלוז?" };
  const lilo = { role: "assistant", content: "פנוי", project: LILO };
  const carmen = { role: "assistant", content: "בטח" };
  expect(projectInFocus([user, { role: "assistant", content: SENT }])).toEqual(
    LILO,
  );
  expect(projectInFocus([lilo, user])).toEqual(LILO);
  expect(projectInFocus([lilo, user, carmen])).toBeNull();
  expect(projectInFocus([user])).toBeNull();
});

test("handOffView shows the hand-off as typing until an answer follows", () => {
  const sent = { role: "assistant", content: SENT };
  const user = { role: "user", content: "ועוד משהו" };
  const lilo = { role: "assistant", content: "פנוי", project: LILO };
  expect(handOffView([sent], 0)).toEqual({ project: LILO, state: "typing" });
  expect(handOffView([sent, user], 0)).toEqual({
    project: LILO,
    state: "typing",
  });
  expect(handOffView([sent, lilo], 0)).toEqual({
    project: LILO,
    state: "hidden",
  });
  expect(handOffView([lilo], 0)).toBeNull();
});
