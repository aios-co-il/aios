import { ACADEMY_CATEGORIES, type AcademyLesson } from "./academyTypes";
import { AI_LESSONS } from "./aiLessons";
import { MARKETING_LESSONS } from "./marketingLessons";
import { SALES_LESSONS } from "./salesLessons";

export type { AcademyLesson } from "./academyTypes";

/** MiniMe's lessons; each one is a short video and an article. */
export const ACADEMY_LESSONS: Array<AcademyLesson> = [
  ...MARKETING_LESSONS,
  ...AI_LESSONS,
  ...SALES_LESSONS,
];

/** The lesson a URL segment names, if there is one. */
export function findLesson(slug: string | undefined) {
  return ACADEMY_LESSONS.find((lesson) => lesson.slug === slug);
}

/** The categories that have lessons, each with its lessons in order. */
export function lessonsByCategory() {
  return ACADEMY_CATEGORIES.map((category) => ({
    ...category,
    lessons: ACADEMY_LESSONS.filter(
      (lesson) => lesson.category === category.key,
    ),
  })).filter((category) => category.lessons.length > 0);
}
