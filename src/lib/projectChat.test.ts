import { expect, test } from "vitest";
import {
  type ChatProjectRoute,
  expectedProject,
  handOffView,
  projectInFocus,
  projectOf,
  spokenAnswer,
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
    emoji: "",
  });
  expect(projectOf({ attachments: [] })).toBeUndefined();
  expect(projectOf(null)).toBeUndefined();
});

test("withoutProjectHeader reads a label with an asterisk", () => {
  expect(
    withoutProjectHeader("🧭 *R*D*\nבוצע", { label: "R*D", emoji: "🧭" }),
  ).toBe("בוצע");
});

test("withoutProjectHeader drops a header without a symbol", () => {
  expect(
    withoutProjectHeader("*לילו*\nמחר פנוי", { label: "לילו", emoji: "" }),
  ).toBe("מחר פנוי");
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

/** One of the user's project routes. */
function route(over: Partial<ChatProjectRoute>): ChatProjectRoute {
  return {
    id: "r",
    tenant_id: "t",
    owner_user_id: "u",
    trigger_word: "לילו",
    aliases: [],
    label: "לילו",
    description: null,
    cloud_session_id: "session_1",
    allowed_phones: [],
    emoji: "🐙",
    is_default: false,
    engine: "claude",
    grok_webhook_url: null,
    grok_webhook_auth: null,
    grok_webhook_signature_header: null,
    active: true,
    purpose: "chat",
    ...over,
  };
}

test("expectedProject names who will answer before the hand-off, as the server routes it", () => {
  const lilo = route({ is_default: true });
  const cto = route({
    id: "c",
    trigger_word: "CTO",
    label: "CTO",
    emoji: "🛠️",
  });
  const routes = [lilo, cto];
  const ask = (content: string) => ({ role: "user", content });

  expect(expectedProject([ask("מה בלוז?")], routes)).toEqual(LILO);
  expect(expectedProject([ask("לילו מה בלוז?")], routes)).toEqual(LILO);
  expect(expectedProject([ask("CTO מה בלוז?")], routes)?.label).toBe("CTO");
  // The chat's project wins over the default.
  const fromCto = {
    role: "assistant",
    content: "בוצע",
    project: { label: "CTO", emoji: "🛠️" },
  };
  expect(expectedProject([fromCto, ask("תודה")], routes)?.label).toBe("CTO");
});

test("expectedProject is silent when Carmen answers or nothing waits", () => {
  const lilo = route({ is_default: true });
  const ask = { role: "user", content: "מה בלוז?" };

  expect(
    expectedProject([{ role: "user", content: "כרמן, מה בלוז?" }], [lilo]),
  ).toBeNull();
  expect(
    expectedProject([{ role: "user", content: "קרסר תבדוק" }], [lilo]),
  ).toBeNull();
  expect(expectedProject([ask], [])).toBeNull();
  expect(expectedProject([ask], [route({})])).toBeNull();
  expect(
    expectedProject([ask], [route({ is_default: true, active: false })]),
  ).toBeNull();
  expect(
    expectedProject(
      [ask],
      [route({ is_default: true, purpose: "meeting_summary" })],
    ),
  ).toBeNull();
  expect(
    expectedProject([ask, { role: "assistant", content: "היי" }], [lilo]),
  ).toBeNull();
  // An earlier hand-off still shows as typing.
  expect(
    expectedProject([{ role: "assistant", content: SENT }, ask], [lilo]),
  ).toBeNull();
});

test("spokenAnswer keeps the hand-off line from the call", () => {
  const spoken = spokenAnswer(`רגע, אני על זה.\n\n${SENT}`);

  expect(spoken).toContain("אמרי רק שאת בודקת");
  expect(spoken).not.toContain("לילו");
  expect(spokenAnswer(" יש 3 לידים ")).toBe("יש 3 לידים");
  expect(spokenAnswer("")).toBe("לא נמצאה תשובה.");
});
