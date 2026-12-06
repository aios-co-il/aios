/** The founder's photo and story, a client's quote and a link onward. */
import { group, longText, text } from "../build.ts";
import { image, link, sectionHeading, sectionType } from "../parts.ts";

export const founderSection = sectionType("המייסד", {
  image: image("תמונה"),
  heading: sectionHeading(),
  paragraph: longText("פסקה שנייה", 600),
  quote: group("ציטוט", {
    text: longText("הציטוט", 400),
    author: text("שם המצטט", 80),
  }),
  link: link("קישור"),
});
