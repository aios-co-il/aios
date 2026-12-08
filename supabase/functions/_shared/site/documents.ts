/** The four kinds of document a site holds: page, post, theme and chrome. */
import {
  choice,
  color,
  group,
  imageFile,
  list,
  longText,
  markdown,
  numberIn,
  optional,
  slug,
  text,
  videoFile,
} from "./build.ts";
import type { ValueOf } from "./fields.ts";
import { link } from "./parts.ts";
import { parseField, type ParseResult } from "./parse.ts";
import { sectionField } from "./section-types.ts";
import { closingProps } from "./sections/closing.ts";

const seo = group("תצוגה בגוגל ובשיתוף", {
  title: text("כותרת הדף", 120),
  description: longText("תיאור", 320),
});

export const pageField = group("עמוד", {
  seo,
  sections: list("סקשנים", sectionField, { min: 1, max: 40 }),
});

export const postField = group("פוסט", {
  title: text("כותרת"),
  category: slug("קטגוריה"),
  summary: longText("תקציר", 400),
  cover: imageFile("תמונת שער"),
  video: videoFile("סרטון"),
  body: markdown("גוף המאמר"),
  // The full spoken text of the video, for search engines and AI answers; shown folded on the page.
  transcript: optional(markdown("תמלול מלא של הסרטון", 60000)),
  action: longText("מה עושים עכשיו", 400),
  seo,
});

/** Google fonts with Hebrew; the site declares each of them. */
const fontOptions = [
  { value: "Heebo", label: "Heebo" },
  { value: "Assistant", label: "Assistant" },
  { value: "Rubik", label: "Rubik" },
  { value: "Noto Sans Hebrew", label: "Noto Sans Hebrew" },
  { value: "Frank Ruhl Libre", label: "Frank Ruhl Libre" },
  { value: "Secular One", label: "Secular One" },
  { value: "Varela Round", label: "Varela Round" },
] as const;

export const themeField = group("עיצוב", {
  // The five brand inputs every other color is derived from (src/theme/brand.ts).
  colors: group("צבעים", {
    ink: color("צבע כהה: טקסט ומשטחים כהים"),
    accent: color("צבע פעולה"),
    accentSoft: color("גוון רך של צבע הפעולה"),
    neutral: color("צבע משני שקט"),
    highlight: color("צבע הדגשה"),
  }),
  fonts: group("גופנים", {
    heading: choice("כותרות", fontOptions),
    body: choice("טקסט", fontOptions),
  }),
  type: group("גדלי טקסט", {
    h1: headingSize("כותרת ראשית"),
    h2: headingSize("כותרת סקשן"),
    h3: headingSize("כותרת משנה"),
    body: numberIn("טקסט רץ", { min: 0.875, max: 1.5, step: 0.0625 }),
  }),
  radius: numberIn("עיגול פינות", { min: 0, max: 2, step: 0.125 }),
});

export const chromeField = group("תפריט ותחתית", {
  nav: list("קישורי התפריט", link("קישור"), { min: 1, max: 10 }),
  login: link("כפתור התחברות"),
  talkLabel: text("כפתור וואטסאפ", 60),
  whatsapp: group("וואטסאפ", {
    phone: text("מספר בפורמט בינלאומי, ספרות בלבד", 15),
    message: longText("הודעת פתיחה", 300),
  }),
  tagline: text("סלוגן"),
  footer: list("קישורי התחתית", link("קישור"), { min: 1, max: 12 }),
  // What every post page shows around the post itself.
  post: group("עמוד פוסט", {
    kicker: text("כותרת עליונה"),
    actionLabel: text("כותרת הפעולה", 60),
    back: link("חזרה לרשימה"),
    closing: group("סיום", closingProps),
  }),
});

export type PageDocument = ValueOf<typeof pageField>;
export type PostDocument = ValueOf<typeof postField>;
export type ThemeDocument = ValueOf<typeof themeField>;
export type ChromeDocument = ValueOf<typeof chromeField>;

/**
 * A page that passes its fields and gives every section its own id; an id is the section's
 * anchor, so two sections sharing one would leave a link with two targets.
 */
export function parsePage(input: unknown): ParseResult<PageDocument> {
  const page = parseField(pageField, input);

  if (!page.ok) {
    return page;
  }

  const ids = page.value.sections.map((section) => section.id);
  const issues = ids.flatMap((id, index) =>
    ids.indexOf(id) === index
      ? []
      : [{ path: `sections[${index}].id`, message: `"${id}" is used twice` }],
  );

  return issues.length > 0 ? { ok: false, issues } : page;
}

/** A heading size in rem, on phones and on wide screens. */
function headingSize(label: string) {
  return group(label, {
    mobile: numberIn("בטלפון", { min: 1.25, max: 4, step: 0.125 }),
    desktop: numberIn("במסך רחב", { min: 1.25, max: 6, step: 0.125 }),
  });
}
