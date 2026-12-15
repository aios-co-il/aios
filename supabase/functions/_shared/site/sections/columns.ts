/** A heading over two or three offers side by side. */
import { group, list, longText, optional, text } from "../build.ts";
import { sectionHeading, sectionType, surface } from "../parts.ts";

const column = group("עמודה", {
  title: text("כותרת"),
  lead: optional(longText("משפט פתיחה", 400)),
  points: list("נקודות", text("נקודה"), { min: 1, max: 8 }),
});

export const columnsSection = sectionType("עמודות", {
  heading: sectionHeading(),
  columns: list("עמודות", column, { min: 2, max: 3 }),
  surface: surface(),
});
