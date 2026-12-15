/** The testimonials page (aios.co.il/testimonials). */
import type { PageDocument } from "../documents.ts";
import { FREEDOM_CLOSING } from "./shared.ts";

/** Client videos, on the experience behind AIOS. */
export const TESTIMONIALS_PAGE: PageDocument = {
  seo: {
    title: "המלצות: לקוחות מספרים על העבודה איתנו | AIOS",
    description:
      "המלצות וידאו של לקוחות על דוד ועל מרקטינג קפטן, הצוות שמנהל את השיווק והמכירות של העסק שלך ב-AIOS.",
  },
  sections: [
    {
      id: "top",
      type: "pageHero",
      hidden: false,
      props: {
        kicker: "הניסיון שמאחורי AIOS",
        title: {
          lines: [
            [{ text: "לקוחות מספרים", accent: false }],
            [{ text: "על העבודה איתנו", accent: false }],
          ],
          dot: true,
        },
        lead: "AIOS חדשה, אבל הצוות שמאחוריה לא. ההמלצות כאן הן על דוד ועל מרקטינג קפטן, האנשים שמנהלים את השיווק שלך גם ב-AIOS.",
      },
    },
    {
      id: "clients",
      type: "testimonials",
      hidden: false,
      props: {
        items: [
          {
            name: "פליקס וויידרמן",
            quote: "דוד הוא מקצוען, מדויק, והכי חשוב, הוא מביא תוצאות.",
            video: "/landing/testimonial-felix.mp4",
            poster: "/landing/testimonial-felix.jpg",
          },
          {
            name: "יעל חלמיש",
            quote: "לעבוד עם דוד זה פשוט תענוג. העבודה איתו קלה ומביאה תוצאות.",
            video: "/landing/testimonial-yael.mp4",
            poster: "/landing/testimonial-yael.jpg",
          },
          {
            name: "עמנואל · רקנטי",
            quote:
              "דוד מנהל לי את הקמפיינים, את מועדון הלקוחות, את כל המעטפת. קפצנו פי שלוש במכירות.",
            video: "/landing/testimonial-emanuel.mp4",
            poster: "/landing/testimonial-emanuel.jpg",
          },
          {
            name: "גדי · סנובה ומרינה דייוורס",
            quote:
              "כל פעם שאנחנו רוצים שינוי, השינוי נעשה מיידי. הלקוחות מגיעים, וזה שווה את הכול.",
            video: "/landing/testimonial-gadi.mp4",
            poster: "/landing/testimonial-gadi.jpg",
          },
        ],
        clients: {
          label: "מבין הלקוחות שלנו:",
          items: ["מן מכונות ניקוי", "מיטבים", "Cryptobit", "Imaga"],
        },
      },
    },
    FREEDOM_CLOSING,
  ],
};
