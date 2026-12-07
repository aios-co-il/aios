import { assertEquals } from "jsr:@std/assert@1";
import { SITE_DEFAULTS } from "./defaults/index.ts";
import { chromeField, parsePage, postField, themeField } from "./documents.ts";
import { parseField } from "./parse.ts";

for (const [slug, page] of Object.entries(SITE_DEFAULTS.pages)) {
  Deno.test(`the default ${slug} page passes its fields unchanged`, () => {
    assertEquals(parsePage(page), { ok: true, value: page });
  });
}

for (const [slug, post] of Object.entries(SITE_DEFAULTS.posts)) {
  Deno.test(`the default ${slug} post passes its fields unchanged`, () => {
    assertEquals(parseField(postField, post), { ok: true, value: post });
  });
}

Deno.test("a post may carry its video's full transcript", () => {
  const post = {
    ...SITE_DEFAULTS.posts["follow-up"],
    transcript: "## פתיחה\n\nשלום לכולם.",
  };

  assertEquals(parseField(postField, post), { ok: true, value: post });
});

Deno.test("the default theme and chrome pass their fields unchanged", () => {
  const { theme, chrome } = SITE_DEFAULTS;

  assertEquals(parseField(themeField, theme), { ok: true, value: theme });
  assertEquals(parseField(chromeField, chrome), { ok: true, value: chrome });
});

Deno.test("two sections of a page cannot share an id", () => {
  const { seo, sections } = SITE_DEFAULTS.pages.testimonials;
  const result = parsePage({ seo, sections: [...sections, sections[0]] });

  assertEquals(result, {
    ok: false,
    issues: [{ path: "sections[3].id", message: '"top" is used twice' }],
  });
});

Deno.test("a section of an unknown type fails the page", () => {
  const { seo, sections } = SITE_DEFAULTS.pages.testimonials;
  const stranger = { id: "x", type: "html", hidden: false, props: {} };
  const result = parsePage({ seo, sections: [...sections, stranger] });

  assertEquals(result, {
    ok: false,
    issues: [
      { path: "sections[3].type", message: "expected one of the known kinds" },
    ],
  });
});

Deno.test("a section's content is checked under its props", () => {
  const { seo, sections } = SITE_DEFAULTS.pages.academy;
  const [hero] = sections;
  const broken = { ...hero, props: { ...hero.props, kicker: "" } };
  const result = parsePage({ seo, sections: [broken] });

  assertEquals(result, {
    ok: false,
    issues: [
      {
        path: "sections[0].props.kicker",
        message: "expected 1 to 160 characters",
      },
    ],
  });
});
