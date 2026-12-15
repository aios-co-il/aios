import { describe, expect, it } from "vitest";
import { clientUpdatesEmptyMessage } from "./clientUpdatesEmptyMessage";

describe("clientUpdatesEmptyMessage", () => {
  it("names the filters when any filter is on", () => {
    expect(clientUpdatesEmptyMessage("all", true)).toBe(
      "אין עדכונים התואמים לסינון",
    );
  });
  it("names the date range when only the range narrows", () => {
    expect(clientUpdatesEmptyMessage("month", false)).toBe(
      "אין עדכונים בחודש האחרון",
    );
    expect(clientUpdatesEmptyMessage("week", false)).toBe(
      "אין עדכונים בשבוע האחרון",
    );
  });
  it("says the client has no updates yet when nothing narrows", () => {
    expect(clientUpdatesEmptyMessage("all", false)).toBe(
      "אין עדיין עדכונים ללקוח הזה",
    );
  });
});
