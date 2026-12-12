import { describe, expect, it } from "vitest";
import { collectRecentLinks } from "./collectRecentLinks";

describe("collectRecentLinks", () => {
  it("keeps each URL once, newest month first, skipping the saved current month", () => {
    const links = collectRecentLinks(
      [
        { id: "a", url: " https://A.com ", anchor: " x " },
        { id: "b", url: "" },
      ],
      "2026-11-01",
      [
        {
          month: "2026-11-01",
          work: { links: [{ id: "s", url: "https://saved.com" }] },
        },
        {
          month: "2026-10-01",
          work: {
            links: [
              { id: "c", url: "https://a.com" },
              { id: "d", url: "https://b.com" },
            ],
          },
        },
      ],
    );
    expect(links.map((l) => [l.url, l.month, l.anchor])).toEqual([
      ["https://A.com", "2026-11-01", "x"],
      ["https://b.com", "2026-10-01", undefined],
    ]);
    expect(links[0].monthLabel).toBe("נובמבר 2026");
  });
});
