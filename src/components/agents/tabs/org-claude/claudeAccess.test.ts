import { describe, expect, it } from "vitest";
import { samePhone } from "./claudeAccess";

describe("samePhone", () => {
  it("reads local and international writing as one phone", () => {
    expect(samePhone("050-123-4567", "972501234567")).toBe(true);
    expect(samePhone("00972501234567", "9720501234567")).toBe(true);
  });

  it("tells apart phones of two countries with the same ending", () => {
    expect(samePhone("972501234567", "447501234567")).toBe(false);
  });
});
