export interface LessonSection {
  heading: string;
  paragraphs: Array<string>;
}

/** The academy's shelves, in the order the page shows them. */
export const ACADEMY_CATEGORIES = [
  { key: "marketing", label: "שיווק" },
  { key: "sales", label: "מכירות" },
  { key: "system", label: "שימוש במערכת" },
] as const;

export type AcademyCategoryKey = (typeof ACADEMY_CATEGORIES)[number]["key"];

export interface AcademyLesson {
  category: AcademyCategoryKey;
  /** URL segment, and the file stem under `/academy/` (`<slug>.mp4`, `.jpg`). */
  slug: string;
  title: string;
  /** One line under the title, in the list and on the lesson page. */
  summary: string;
  /** The single thing to do after the lesson. */
  action: string;
  sections: Array<LessonSection>;
}
