/** The section library: every type a page may hold. A new type is a code change. */
import { variants } from "./build.ts";
import type { ValueOf } from "./fields.ts";
import { bannerSection } from "./sections/banner.ts";
import { closingSection } from "./sections/closing.ts";
import { columnsSection } from "./sections/columns.ts";
import { faqSection } from "./sections/faq.ts";
import { founderSection } from "./sections/founder.ts";
import { heroSection } from "./sections/hero.ts";
import { lessonListSection } from "./sections/lesson-list.ts";
import { linesSection } from "./sections/lines.ts";
import { pageHeroSection } from "./sections/page-hero.ts";
import { systemSection } from "./sections/system.ts";
import { testimonialsSection } from "./sections/testimonials.ts";
import { videoSection } from "./sections/video.ts";

export const sectionField = variants("סקשן", "type", {
  hero: heroSection,
  pageHero: pageHeroSection,
  lines: linesSection,
  columns: columnsSection,
  system: systemSection,
  video: videoSection,
  founder: founderSection,
  banner: bannerSection,
  faq: faqSection,
  closing: closingSection,
  testimonials: testimonialsSection,
  lessonList: lessonListSection,
});

/** One section of a page: `{ id, type, hidden, props }`. */
export type Section = ValueOf<typeof sectionField>;

export type SectionType = Section["type"];

/** A section of one type, such as `SectionOf<"hero">`. */
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;
