/** The homepage (aios.co.il). */
import type { PageDocument } from "../documents.ts";
import {
  HOME_FAQ,
  HOME_FOUNDER,
  HOME_PARTNERS,
  HOME_STEPS,
  HOME_VIDEO,
} from "./home-proof.ts";
import { HOME_HERO, HOME_PROBLEM, HOME_TOGETHER } from "./home-story.ts";
import { HOME_MODULES_END } from "./home-modules-end.ts";
import { HOME_MODULES_START } from "./home-modules-start.ts";
import { DEFAULT_SEO, FREEDOM_CLOSING } from "./shared.ts";

/** The homepage's sections, in the order the page shows them. */
export const HOME_PAGE: PageDocument = {
  seo: DEFAULT_SEO,
  sections: [
    HOME_HERO,
    HOME_PROBLEM,
    HOME_TOGETHER,
    {
      id: "system",
      type: "system",
      hidden: false,
      props: {
        heading: { title: "מה המערכת עושה בשבילך.", subtitle: "תלחץ ותראה." },
        modules: [...HOME_MODULES_START, ...HOME_MODULES_END],
        chips: {
          label: "ועוד במערכת:",
          items: [
            "דיוור",
            "דפי נחיתה",
            "סושיאל",
            "ספקים",
            "קליטת לקוחות",
            "סוכני AI",
          ],
        },
      },
    },
    HOME_VIDEO,
    HOME_FOUNDER,
    HOME_STEPS,
    HOME_PARTNERS,
    HOME_FAQ,
    FREEDOM_CLOSING,
  ],
};
