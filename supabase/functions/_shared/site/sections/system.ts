/** The product as a chat: pick a module, read the answer, see the screen. */
import { group, list, longText, slug, text } from "../build.ts";
import { chips, sectionHeading, sectionType } from "../parts.ts";
import { systemMock } from "./system-mock.ts";

const systemModule = group("מודול", {
  key: slug("מזהה"),
  label: text("שם בלשונית", 40),
  question: text("השאלה של בעל העסק"),
  answer: longText("התשובה של MiniMe", 400),
  mockTitle: text("כותרת מסך ההדגמה", 40),
  mock: systemMock,
});

export const systemSection = sectionType("המערכת", {
  heading: sectionHeading(),
  modules: list("מודולים", systemModule, { min: 1, max: 12 }),
  chips: chips("מודולים נוספים"),
});
