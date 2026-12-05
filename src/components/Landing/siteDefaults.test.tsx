import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { SITE_DEFAULTS } from "@functions/_shared/site/defaults/index.ts";
import {
  chromeField,
  pageField,
  postField,
} from "@functions/_shared/site/documents.ts";
import type { Field } from "@functions/_shared/site/fields.ts";
import Academy from "@/pages/Academy";
import AcademyLesson from "@/pages/AcademyLesson";
import Landing from "@/pages/Landing";
import Testimonials from "@/pages/Testimonials";
import WhiteLabel from "@/pages/WhiteLabel";
import { AIOS_BRAND } from "@/theme/brand";
import { contentStrings } from "./siteDefaults.test-fixture";

// Until the marketing pages move to the site app (docs/site-cms-plan.md, phase 3) their content
// lives twice: in this folder, and in the site defaults the site app will render. When a test
// here fails after a content change, make the same change in DEFAULTS_FOLDER.
const DEFAULTS_FOLDER = "supabase/functions/_shared/site/defaults/";

vi.mock("./useSignedInRedirect", () => ({ useSignedInRedirect: vi.fn() }));

const { pages, posts, chrome, theme } = SITE_DEFAULTS;

/** Each live marketing page with the default document that must match it. */
const LIVE_PAGES: Array<{ path: string; field: Field; document: unknown }> = [
  { path: "/", field: pageField, document: pages.home },
  { path: "/testimonials", field: pageField, document: pages.testimonials },
  { path: "/white-label", field: pageField, document: pages["white-label"] },
  { path: "/academy", field: pageField, document: pages.academy },
  ...Object.entries(posts).map(([slug, post]) => ({
    path: `/academy/${slug}`,
    field: postField,
    document: post,
  })),
];

/** Words the components write themselves; they are layout, not content. */
const COMPONENT_WORDS = ["המחשה"];

/** Categories with no lesson yet; the academy page hides them until they have one. */
const EMPTY_CATEGORY_LABELS = pages.academy.sections.flatMap((section) =>
  section.type === "lessonList"
    ? section.props.categories
        .filter(({ key }) =>
          Object.values(posts).every((post) => post.category !== key),
        )
        .map(({ label }) => label)
    : [],
);

const ALL_DEFAULT_STRINGS = [
  ...LIVE_PAGES.flatMap((page) => contentStrings(page.field, page.document)),
  ...contentStrings(chromeField, chrome),
  ...COMPONENT_WORDS,
].map(squeeze);

/** `text` with every run of whitespace as one space, as the browser shows it. */
function squeeze(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** What a visitor can read on the page at `path`, after opening every module tab. */
async function readPage(path: string) {
  const user = userEvent.setup();
  const { container, unmount } = render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/testimonials" element={<Testimonials />} />
        <Route path="/white-label" element={<WhiteLabel />} />
        <Route path="/academy" element={<Academy />} />
        <Route path="/academy/:slug" element={<AcademyLesson />} />
      </Routes>
    </MemoryRouter>,
  );
  let words = container.textContent ?? "";

  for (const tab of screen.queryAllByRole("tab")) {
    await user.click(tab);
    words += ` ${container.textContent}`;
  }

  const attributes = [...container.querySelectorAll("*")].flatMap((element) =>
    ["alt", "aria-label", "src", "poster", "href"].map((name) =>
      decodeURIComponent(element.getAttribute(name) ?? ""),
    ),
  );
  const title = document.title;
  unmount();

  return {
    words: squeeze(words),
    around: squeeze(attributes.join(" ")),
    title,
  };
}

describe("site defaults", () => {
  const indexHtml = squeeze(readFileSync("index.html", "utf8"));

  beforeAll(() => {
    // happy-dom has neither; Reveal and usePageScroll call them.
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal("scrollTo", vi.fn());
  });

  it.each(LIVE_PAGES)(
    "hold every text, link and file of $path",
    async ({ path, field, document }) => {
      const page = await readPage(path);
      const shown = [page.words, page.around, page.title, indexHtml].join(" ");
      const missing = contentStrings(field, document)
        .map(squeeze)
        .filter((text) => !EMPTY_CATEGORY_LABELS.includes(text))
        .filter((text) => !shown.includes(text));

      expect(missing, `not on the page; see ${DEFAULTS_FOLDER}`).toEqual([]);
    },
  );

  it.each(LIVE_PAGES)("leave no Hebrew text of $path out", async ({ path }) => {
    const page = await readPage(path);
    const longestFirst = [...ALL_DEFAULT_STRINGS].sort(
      (a, b) => b.length - a.length,
    );
    const leftover = longestFirst.reduce(
      (words, text) => words.split(text).join(" "),
      page.words,
    );

    // A lone letter is the initial a demo row draws from its name, not a word of its own.
    const unknownWords = leftover.match(/[א-ת]{2,}/g) ?? [];

    expect(unknownWords, `missing from ${DEFAULTS_FOLDER}`).toEqual([]);
  });

  it("hold the header, the footer and what surrounds a post", async () => {
    const home = await readPage("/");
    const lesson = await readPage(`/academy/${Object.keys(posts)[0]}`);
    const shown = [home.words, home.around, lesson.words, lesson.around];
    const missing = contentStrings(chromeField, chrome)
      .map(squeeze)
      .filter((text) => !shown.join(" ").includes(text));

    expect(missing).toEqual([]);
  });

  it("use the AIOS brand colors", () => {
    expect(theme.colors).toEqual(AIOS_BRAND);
  });
});
