import { describe, expect, it } from "vitest";
import { monthlyPdfFilename, shareErrorMessage } from "./shareErrorMessage";

describe("shareErrorMessage", () => {
  it("points at the missing share table", () => {
    expect(shareErrorMessage({ code: "42P01" }, "x")).toContain(
      "seo_monthly_shares",
    );
    expect(shareErrorMessage({ message: "boom" }, "x")).toBe("boom");
    expect(shareErrorMessage(null, "fallback")).toBe("fallback");
  });

  it("builds a safe PDF name", () => {
    expect(monthlyPdfFilename("לקוח א/ב", "נובמבר 2026")).toBe(
      "seo-לקוח-א-ב-נובמבר-2026.pdf",
    );
  });
});
