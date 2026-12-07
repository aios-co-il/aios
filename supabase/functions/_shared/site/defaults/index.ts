/**
 * The content a site shows before anyone edits it: today's marketing pages. A site with no
 * stored document renders these, and they are the fallback when stored content fails its check
 * (docs/site-cms-plan.md §3.3, §3.5).
 */
import { ACADEMY_PAGE } from "./academy.ts";
import { SITE_CHROME, SITE_THEME } from "./chrome.ts";
import { HOME_PAGE } from "./home.ts";
import { ACADEMY_POSTS } from "./posts.ts";
import { TESTIMONIALS_PAGE } from "./testimonials.ts";
import { WHITE_LABEL_PAGE } from "./white-label.ts";

export const SITE_DEFAULTS = {
  /** Pages by slug; `home` is the page at `/`. */
  pages: {
    home: HOME_PAGE,
    testimonials: TESTIMONIALS_PAGE,
    "white-label": WHITE_LABEL_PAGE,
    academy: ACADEMY_PAGE,
  },
  /** Posts by slug. */
  posts: ACADEMY_POSTS,
  theme: SITE_THEME,
  chrome: SITE_CHROME,
};
