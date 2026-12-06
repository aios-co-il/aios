/** The two offer sections of the partners page. */
import type { SectionOf } from "../section-types.ts";

/** The two ways a partner can work with AIOS; they can take one or both. */
export const WHITE_LABEL_MODELS: SectionOf<"columns"> = {
  id: "models",
  type: "columns",
  hidden: false,
  props: {
    heading: {
      title: "שתי דרכים לעבוד איתנו.",
      subtitle: "אפשר אחת, אפשר את שתיהן.",
    },
    columns: [
      {
        title: "המערכת במיתוג שלך",
        lead: "הלקוחות שלך נכנסים למערכת עם השם והלוגו שלך. מבחינתם זו המערכת של הסוכנות.",
        points: [
          "מיתוג, תפריטים ומונחים בהתאמה לסוכנות שלך",
          "סביבה נפרדת לכל לקוח, ותמונה אחת של כולם אצלך",
          "הרשאות לכל איש צוות, לפי מודול",
        ],
      },
      {
        title: "ניהול שיווק בשמך",
        lead: "מנהלי השיווק שלנו מנהלים את הלקוחות שלך תחת השם שלך. אתה מוכר ושומר על הקשר, אנחנו מבצעים.",
        points: [
          "אסטרטגיה, קמפיינים, SEO ו-GEO, דיוור וסושיאל",
          "דיווח שוטף אליך, לא ללקוח",
          "הלקוח נשאר שלך, תמיד",
        ],
      },
    ],
    surface: "contrast",
  },
};

/** Who the partnership fits and what each side gains. */
export const WHITE_LABEL_AUDIENCES: SectionOf<"columns"> = {
  id: "audiences",
  type: "columns",
  hidden: false,
  props: {
    heading: { title: "למי זה מתאים.", subtitle: "ומה כל אחד מרוויח." },
    columns: [
      {
        title: "סוכנויות שיווק",
        lead: "יש לך לקוחות וצוות, אבל כל לקוח מנוהל בכלים אחרים והדוחות נבנים ידנית.",
        points: [
          "מערכת אחת לכל הלקוחות, במיתוג שלך",
          "פחות עבודה ידנית על כל לקוח",
          "אפשרות לקחת יותר לקוחות בלי להגדיל צוות",
        ],
      },
      {
        title: "יועצים עסקיים",
        lead: "אתה מלווה עסקים ורואה שהשיווק והמכירות שלהם לא מנוהלים, אבל זה לא התחום שלך.",
        points: [
          "שירות ניהול שיווק מלא שאתה מציע תחת השם שלך",
          "מערכת שמראה לך וללקוח מה קורה בפועל",
          "מקור הכנסה נוסף מלקוחות קיימים",
        ],
      },
    ],
    surface: "plain",
  },
};
