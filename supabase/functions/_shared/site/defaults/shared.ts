/** Content that several pages repeat. */
import type { PageDocument } from "../documents.ts";
import type { SectionOf } from "../section-types.ts";

/** The title and description of a page that sets none of its own. */
export const DEFAULT_SEO: PageDocument["seo"] = {
  title: "AIOS | בונים עסק שנותן לך חופש",
  description:
    "AIOS: מערכת הפעלה לשיווק ומכירות מבוססת בינה מלאכותית, מנוהלת על ידי בעלי מקצוע. בונים עסק שנותן לך חופש.",
};

/** The closing call the homepage, the testimonials page and the academy share. */
export const FREEDOM_CLOSING: SectionOf<"closing"> = {
  id: "talk",
  type: "closing",
  hidden: false,
  props: {
    title: {
      lines: [
        [{ text: "בוא נבנה לך עסק", accent: false }],
        [
          { text: "שנותן לך ", accent: false },
          { text: "חופש", accent: true },
          { text: ".", accent: false },
        ],
      ],
      dot: false,
    },
    lead: "שיחת היכרות של 20 דקות. תצא ממנה עם תמונה ברורה של מה אפשר לשחרר ממך.",
    talkLabel: "דברו איתנו בוואטסאפ",
  },
};
