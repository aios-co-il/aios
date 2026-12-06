/** The homepage's opening: headline, calls to action, MiniMe and the integrations strip. */
import { list, longText, text } from "../build.ts";
import { chips, image, link, richTitle, sectionType } from "../parts.ts";

export const heroSection = sectionType("פתיח דף הבית", {
  title: richTitle("כותרת ראשית"),
  lead: longText("משפט פתיחה", 400),
  leadStrong: text("משפט מודגש"),
  talkLabel: text("כפתור וואטסאפ", 60),
  secondary: link("כפתור משני"),
  points: list("נקודות", text("נקודה"), { min: 1, max: 6 }),
  image: image("תמונה"),
  // The component places four cards around the image; their positions are design, not content.
  cards: list("כרטיסים מרחפים", text("כרטיס", 60), { min: 4, max: 4 }),
  integrations: chips("חיבורים"),
});
