import { describe, expect, it } from "vitest";
import { gaSyncRange } from "./gaRecords";

describe("gaSyncRange", () => {
  it("covers the last 90 days", () => {
    expect(gaSyncRange(new Date("2026-12-11T10:00:00Z"))).toEqual({
      startDate: "2026-09-12",
      endDate: "2026-12-11",
    });
  });
});
