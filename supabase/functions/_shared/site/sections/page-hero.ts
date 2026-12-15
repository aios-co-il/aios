/** The opening block of an inner page. */
import { longText, optional, text } from "../build.ts";
import { link, richTitle, sectionType } from "../parts.ts";

export const pageHeroSection = sectionType("פתיח עמוד פנימי", {
  kicker: text("כותרת עליונה"),
  title: richTitle("כותרת ראשית"),
  lead: longText("משפט פתיחה", 400),
  talkLabel: optional(text("כפתור וואטסאפ", 60)),
  secondary: optional(link("כפתור משני")),
});
