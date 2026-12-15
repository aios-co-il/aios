import { describe, expect, test } from "vitest";
import {
  NOT_RELEVANT_STATUS,
  notRelevantStatusKeys,
  withNotRelevantHidden,
} from "./notRelevantFilter";

describe("notRelevantStatusKeys", () => {
  test("includes the built-in key and custom statuses labelled לא רלוונטי", () => {
    expect(
      notRelevantStatusKeys([
        { status_key: "in_progress", label: "בעבודה" },
        { status_key: "custom_1", label: " לא רלוונטי " },
      ]),
    ).toStrictEqual([NOT_RELEVANT_STATUS, "custom_1"]);
  });
});

describe("withNotRelevantHidden", () => {
  const keys = [NOT_RELEVANT_STATUS];

  test("hides not-relevant leads when no response filter is set", () => {
    expect(
      withNotRelevantHidden({ selected: [], mode: "show" }, false, keys),
    ).toStrictEqual({ selected: [NOT_RELEVANT_STATUS], mode: "hide" });
  });

  test("adds not-relevant to a hide filter", () => {
    expect(
      withNotRelevantHidden(
        { selected: ["no_answer_1"], mode: "hide" },
        false,
        keys,
      ),
    ).toStrictEqual({
      selected: ["no_answer_1", NOT_RELEVANT_STATUS],
      mode: "hide",
    });
  });

  test("keeps a show filter, so choosing לא רלוונטי shows those leads", () => {
    const filter = { selected: [NOT_RELEVANT_STATUS], mode: "show" as const };
    expect(withNotRelevantHidden(filter, false, keys)).toBe(filter);
  });

  test("changes nothing when the user shows not-relevant leads", () => {
    const filter = { selected: [], mode: "show" as const };
    expect(withNotRelevantHidden(filter, true, keys)).toBe(filter);
  });
});
