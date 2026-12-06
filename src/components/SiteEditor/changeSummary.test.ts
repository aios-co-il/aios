import { describe, expect, it } from "vitest";
import { changeSummary } from "./changeSummary";

function section(id: string, title = id) {
  return { id, type: "banner", hidden: false, props: { title } };
}

describe("changeSummary", () => {
  it("names a first publish", () => {
    expect(changeSummary(null, { seo: {}, sections: [] })).toEqual([
      "מסמך חדש: יפורסם לראשונה",
    ]);
  });

  it("lists added, changed and removed sections, a new order and the SEO", () => {
    const published = {
      seo: { title: "a" },
      sections: [section("one"), section("two"), section("three")],
    };
    const draft = {
      seo: { title: "b" },
      sections: [section("two"), section("one", "new"), section("four")],
    };

    expect(changeSummary(published, draft)).toEqual([
      "שונה סקשן one",
      "נוסף סקשן four",
      "הוסר סקשן three",
      "סדר הסקשנים השתנה",
      "כותרת ותיאור לגוגל",
    ]);
  });

  it("is empty when nothing changed", () => {
    const page = { seo: {}, sections: [section("one")] };
    expect(changeSummary(page, structuredClone(page))).toEqual([]);
    expect(changeSummary({ radius: 1 }, { radius: 1 })).toEqual([]);
  });
});
