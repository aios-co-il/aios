/** Fields that several section types share. */
import {
  blankableText,
  choice,
  group,
  href,
  imageFile,
  list,
  longText,
  optional,
  slug,
  text,
  toggle,
  videoFile,
} from "./build.ts";
import type { Shape } from "./fields.ts";

/**
 * A section type: the envelope every section has, around the type's own props. `id` is also the
 * section's anchor on the page, so a link to `/#faq` reaches the section whose id is `faq`.
 */
export function sectionType<S extends Shape>(label: string, props: S) {
  return group(label, {
    id: slug("מזהה ועוגן"),
    hidden: toggle("מוסתר"),
    props: group("תוכן", props),
  });
}

/**
 * A page's main title: lines of segments, where an accented segment takes the brand color.
 * Segments instead of markup, so a title can hold no HTML.
 */
export function richTitle(label: string) {
  const segment = group("קטע", {
    text: text("טקסט"),
    accent: toggle("בצבע המותג"),
  });
  const line = list("שורה", segment, { min: 1, max: 4 });

  return group(label, {
    lines: list("שורות", line, { min: 1, max: 4 }),
    dot: toggle("נקודה ירוקה בסוף"),
  });
}

/** A section's kicker, two-tone title and lead paragraph. */
export function sectionHeading() {
  return group("כותרת", {
    kicker: optional(text("כותרת עליונה")),
    title: text("כותרת"),
    subtitle: optional(text("שורה שנייה")),
    body: optional(longText("פסקת פתיחה")),
  });
}

/** A labelled link or secondary button. */
export function link(label: string) {
  return group(label, { label: text("טקסט"), href: href("יעד") });
}

/** An image with its description for screen readers. */
export function image(label: string) {
  return group(label, {
    src: imageFile("קובץ"),
    alt: blankableText("תיאור לנגישות", 240),
  });
}

/** A video that plays in place, with its poster. */
export function video(label: string) {
  return group(label, {
    src: videoFile("קובץ"),
    poster: imageFile("תמונת פתיחה"),
    label: text("תיאור לנגישות", 240),
  });
}

/** A labelled row of short names. */
export function chips(label: string) {
  return group(label, {
    label: text("תווית"),
    items: list("פריטים", text("פריט", 60), { min: 1 }),
  });
}

/** Title-and-text rows. */
export function lineRows() {
  const line = group("שורה", {
    title: text("כותרת"),
    desc: longText("טקסט", 400),
  });

  return list("שורות", line, { min: 1, max: 8 });
}

/** The background a section sits on. */
export function surface() {
  return choice("רקע", [
    { value: "plain", label: "רגיל" },
    { value: "card", label: "כרטיס" },
    { value: "contrast", label: "כהה" },
  ]);
}
