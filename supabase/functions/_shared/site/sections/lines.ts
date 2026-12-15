/** A heading over title-and-text rows: the problems, and the numbered steps. */
import { optional, toggle } from "../build.ts";
import {
  chips,
  lineRows,
  sectionHeading,
  sectionType,
  surface,
} from "../parts.ts";

export const linesSection = sectionType("שורות", {
  heading: sectionHeading(),
  lines: lineRows(),
  numbered: toggle("ממוספר"),
  surface: surface(),
  divider: toggle("קו מפריד מעל"),
  chips: optional(chips("תגיות")),
});
