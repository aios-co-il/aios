/** The academy's lessons under their categories; the lessons themselves are `post` documents. */
import { group, list, slug, text } from "../build.ts";
import { sectionType } from "../parts.ts";

const category = group("קטגוריה", {
  key: slug("מזהה"),
  label: text("שם", 40),
});

export const lessonListSection = sectionType("רשימת שיעורים", {
  categories: list("קטגוריות", category, { min: 1, max: 8 }),
  watchLabel: text("תווית צפייה", 40),
});
