/** Client videos that play in place, and the names of more clients. */
import { group, imageFile, list, longText, text, videoFile } from "../build.ts";
import { chips, sectionType } from "../parts.ts";

const testimonial = group("המלצה", {
  name: text("שם", 80),
  quote: longText("ציטוט", 400),
  video: videoFile("סרטון"),
  poster: imageFile("תמונת פתיחה"),
});

export const testimonialsSection = sectionType("המלצות", {
  items: list("המלצות", testimonial, { min: 1, max: 12 }),
  clients: chips("לקוחות נוספים"),
});
