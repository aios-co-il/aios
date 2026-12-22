import { describe, expect, it } from "vitest";
import { isAhrefsDomain } from "./domain";

describe("stored Ahrefs domain matching", () => {
  it("keeps exact domain matching and refuses malformed settings", () => {
    expect(isAhrefsDomain({ targetDomain: "example.com" }, "example.com")).toBe(
      true,
    );
    expect(isAhrefsDomain({ targetDomain: "EXAMPLE.com" }, "example.com")).toBe(
      false,
    );
    expect(isAhrefsDomain({ targetDomain: 123 }, "123")).toBe(false);
    expect(isAhrefsDomain(null, "example.com")).toBe(false);
    expect(isAhrefsDomain(["example.com"], "example.com")).toBe(false);
  });
});
