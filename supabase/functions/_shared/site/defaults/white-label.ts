/** The page for agencies and business consultants (aios.co.il/white-label). */
import type { PageDocument } from "../documents.ts";
import {
  WHITE_LABEL_AUDIENCES,
  WHITE_LABEL_MODELS,
} from "./white-label-offers.ts";

/** The system under the partner's brand, and marketing run in their name. */
export const WHITE_LABEL_PAGE: PageDocument = {
  seo: {
    title: "AIOS במיתוג שלך: לסוכנויות שיווק ויועצים עסקיים | AIOS",
    description:
      "AIOS בווייט לייבל: מערכת השיווק והמכירות במיתוג שלך, וצוות מנהלי שיווק שעובד מאחורי הקלעים בשביל הלקוחות שלך.",
  },
  sections: [
    {
      id: "top",
      type: "pageHero",
      hidden: false,
      props: {
        kicker: "לסוכנויות שיווק וליועצים עסקיים",
        title: {
          lines: [
            [{ text: "המערכת שלנו.", accent: false }],
            [
              { text: "השם ", accent: false },
              { text: "שלך", accent: true },
            ],
          ],
          dot: true,
        },
        lead: "אנחנו לא מנהלים שיווק רק ללקוחות שלנו. אנחנו מנהלים גם בשמך: AIOS במיתוג שלך, וצוות מנהלי שיווק שעובד מאחורי הקלעים בשביל הלקוחות שלך.",
        talkLabel: "בוא נדבר על שיתוף פעולה",
        secondary: { label: "איך זה עובד", href: "#models" },
      },
    },
    WHITE_LABEL_MODELS,
    WHITE_LABEL_AUDIENCES,
    {
      id: "steps",
      type: "lines",
      hidden: false,
      props: {
        heading: { title: "איך מתחילים.", subtitle: "שלושה צעדים." },
        lines: [
          {
            title: "שיחת היכרות",
            desc: "מבינים איך אתה עובד היום, כמה לקוחות יש לך ומה אתה רוצה להציע להם.",
          },
          {
            title: "מקימים את הסביבה שלך",
            desc: "המערכת עם השם והלוגו שלך, והלקוח הראשון מחובר.",
          },
          {
            title: "מוסיפים לקוחות",
            desc: "אתה מצרף לקוחות בקצב שלך. אם בחרת גם בניהול, הצוות שלנו נכנס לעבודה.",
          },
        ],
        numbered: true,
        surface: "plain",
        divider: true,
      },
    },
    {
      id: "faq",
      type: "faq",
      hidden: false,
      props: {
        heading: { title: "שאלות", subtitle: "שכדאי לשאול." },
        items: [
          {
            question: "הלקוחות שלי ידעו שזה אתם?",
            answer: "לא, אלא אם תרצה. המערכת והשירות מוצגים תחת השם שלך.",
          },
          {
            question: "של מי הלקוח?",
            answer: "שלך. אנחנו לא פונים ללקוחות שלך ולא משווקים להם ישירות.",
          },
          {
            question: "אפשר לקבל רק את המערכת, בלי הניהול?",
            answer:
              "כן. לסוכנות עם צוות משלה המערכת לבד יכולה להספיק. ליועץ עסקי בלי צוות שיווק, השילוב עם הניהול הוא בדרך כלל מה שעובד.",
          },
        ],
      },
    },
    {
      id: "talk",
      type: "closing",
      hidden: false,
      props: {
        title: {
          lines: [
            [{ text: "המערכת שלנו.", accent: false }],
            [
              { text: "השם ", accent: false },
              { text: "שלך", accent: true },
              { text: ".", accent: false },
            ],
          ],
          dot: false,
        },
        lead: "שיחת היכרות של 20 דקות, ונראה אם ואיך זה מתאים לסוכנות או לייעוץ שלך.",
        talkLabel: "דברו איתנו בוואטסאפ",
      },
    },
  ],
};
