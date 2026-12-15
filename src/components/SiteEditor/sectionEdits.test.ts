import { describe, expect, it } from "vitest";
import { sectionField } from "@functions/_shared/site/section-types.ts";
import { freeId, newSection, sectionActions, sectionsOf } from "./sectionEdits";

const sections = [
  { id: "hero", type: "hero", hidden: false },
  { id: "faq", type: "faq", hidden: false },
];

describe("section edits", () => {
  it("duplicates a section under a free id, right after it", () => {
    const next = sectionActions.duplicate(sections, 0);

    expect(next.map((section) => section.id)).toEqual([
      "hero",
      "hero-2",
      "faq",
    ]);
  });

  it("hides, moves and removes", () => {
    expect(sectionActions.toggleHidden(sections, 1)[1]?.hidden).toBe(true);
    expect(sectionActions.move(sections, 1, -1).map((s) => s.id)).toEqual([
      "faq",
      "hero",
    ]);
    expect(sectionActions.remove(sections, 0).map((s) => s.id)).toEqual([
      "faq",
    ]);
  });

  it("finds a free id and builds a new section of a type", () => {
    expect(freeId(sections, "faq")).toBe("faq-2");

    const banner = newSection(sectionField, "banner", sections);
    expect(banner).toMatchObject({
      type: "banner",
      hidden: false,
      id: "banner-2",
    });
  });

  it("reads only entries shaped like sections", () => {
    expect(
      sectionsOf({ sections: [...sections, "x", { id: 1 }] }),
    ).toHaveLength(2);
  });
});
