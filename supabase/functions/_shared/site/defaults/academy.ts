/** The academy page (aios.co.il/academy). */
import type { PageDocument } from "../documents.ts";
import { FREEDOM_CLOSING } from "./shared.ts";

/** MiniMe's lessons under their categories. */
export const ACADEMY_PAGE: PageDocument = {
  seo: {
    title: "האקדמיה של MiniMe: שיווק ומכירות בכמה דקות | AIOS",
    description:
      "שיעורי וידאו קצרים בשיווק ומכירות לבעלי עסקים: פולואפ ללידים, הוק-סיפור-הצעה, פירמידת השוק ו-AI בעסק. האקדמיה של MiniMe מבית AIOS.",
  },
  sections: [
    {
      id: "top",
      type: "pageHero",
      hidden: false,
      props: {
        kicker: "האקדמיה של MiniMe",
        title: {
          lines: [
            [{ text: "שיווק ומכירות", accent: false }],
            [{ text: "בכמה דקות", accent: false }],
          ],
          dot: true,
        },
        lead: "שיעורים קצרים וממוקדים לבעלי עסקים. בכל שיעור סרטון קצר של MiniMe, מאמר שמרחיב, ודבר אחד לעשות עוד היום.",
      },
    },
    {
      id: "lessons",
      type: "lessonList",
      hidden: false,
      props: {
        categories: [
          { key: "marketing", label: "שיווק" },
          { key: "sales", label: "מכירות" },
          { key: "system", label: "שימוש במערכת" },
        ],
        watchLabel: "▶ לצפייה",
      },
    },
    FREEDOM_CLOSING,
  ],
};
