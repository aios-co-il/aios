/** The final call to action on a dark panel. */
import { longText, text } from "../build.ts";
import { richTitle, sectionType } from "../parts.ts";

export const closingProps = {
  title: richTitle("כותרת"),
  lead: longText("משפט", 400),
  talkLabel: text("כפתור וואטסאפ", 60),
};

export const closingSection = sectionType("סיום", closingProps);
