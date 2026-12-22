import { describe, expect, it } from "vitest";
import { getAlertMessage } from "./presentation";

describe("campaign alert detail messages", () => {
  it("preserves text and numeric messages without coercing malformed details", () => {
    expect(getAlertMessage({ message: "Campaign stopped" })).toBe(
      "Campaign stopped",
    );
    expect(getAlertMessage({ message: 0 })).toBe(0);
    expect(getAlertMessage({ message: { text: "nested" } })).toBeNull();
    expect(getAlertMessage(["Campaign stopped"])).toBeNull();
    expect(getAlertMessage(null)).toBeNull();
  });
});
