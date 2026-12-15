/** Questions that open in place. */
import { group, list, longText, text } from "../build.ts";
import { sectionHeading, sectionType } from "../parts.ts";

const faq = group("שאלה", {
  question: text("שאלה"),
  answer: longText("תשובה", 800),
});

export const faqSection = sectionType("שאלות ותשובות", {
  heading: sectionHeading(),
  items: list("שאלות", faq, { min: 1, max: 20 }),
});
