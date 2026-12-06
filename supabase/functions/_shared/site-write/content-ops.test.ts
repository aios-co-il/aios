import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import {
  addSection,
  hideSection,
  mergeDeep,
  moveSection,
  updateSection,
} from "./content-ops.ts";
import { SiteWriteError } from "./editor.ts";

function section(id: string) {
  return { id, type: "banner", hidden: false, props: { title: id, tone: "x" } };
}

const page = {
  seo: { title: "t" },
  sections: [section("a"), section("b"), section("c")],
};

function ids(content: { sections: Array<{ id: string }> }) {
  return content.sections.map((s) => s.id);
}

describe("content ops", () => {
  it("lays new props over one section and keeps the rest", () => {
    const next = updateSection(page, "b", { title: "new" }) as typeof page;
    assertEquals(next.sections[1].props, { title: "new", tone: "x" });
    assertEquals(next.sections[0], page.sections[0]);
    assertEquals(next.seo, page.seo);
  });

  it("hides and moves a section", () => {
    assertEquals(
      (hideSection(page, "a", true) as typeof page).sections[0].hidden,
      true,
    );
    assertEquals(ids(moveSection(page, "a", 2) as typeof page), [
      "b",
      "c",
      "a",
    ]);
    assertEquals(ids(moveSection(page, "c", -4) as typeof page), [
      "c",
      "a",
      "b",
    ]);
  });

  it("adds a section after another with an id free on the page", () => {
    const added = addSection(page, { type: "banner", props: {}, id: "a" }, "a");
    assertEquals(added.id, "a-2");
    assertEquals(ids(added.page as typeof page), ["a", "a-2", "b", "c"]);
  });

  it("names the page's ids when a section is missing", () => {
    const error = assertThrows(
      () => updateSection(page, "z", {}),
      SiteWriteError,
    );
    assertEquals(error.code, "not_found");
    assertEquals(error.message.includes("a, b, c"), true);
  });

  it("merges objects deeply and replaces lists", () => {
    assertEquals(
      mergeDeep(
        { colors: { ink: "#000", accent: "#111" }, list: [1, 2] },
        {
          colors: { accent: "#222" },
          list: [3],
        },
      ),
      { colors: { ink: "#000", accent: "#222" }, list: [3] },
    );
  });
});
