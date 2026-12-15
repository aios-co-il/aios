/** A quiet strip that points to another page. */
import { longText, text } from "../build.ts";
import { link, sectionType } from "../parts.ts";

export const bannerSection = sectionType("פס הפניה", {
  title: text("כותרת"),
  text: longText("טקסט", 400),
  link: link("כפתור"),
});
