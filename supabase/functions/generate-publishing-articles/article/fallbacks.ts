import type { FaqItem, InfographicItem } from "./parts.ts";

/** Inserted when the model leaves out the required list. */
export const FALLBACK_LIST =
  "LIST: בדקו את הצורך האמיתי | השוו בין אפשרויות | שאלו על תהליך העבודה | ודאו מה כלול במחיר | בקשו דוגמאות מהשטח";

/** Inserted when the model leaves out the required tip box. */
export const FALLBACK_TIP =
  "TIP: לפני שמחליטים, כדאי לרשום את המטרה, התקציב והאילוצים — כך קל יותר להשוות הצעות ולשאול שאלות מדויקות.";

/** Prepended when the model returns fewer than three infographic items. */
export const FALLBACK_INFOGRAPHIC_ITEMS: Array<InfographicItem> = [
  {
    value: "01",
    label: "הגדרת הצורך",
    description: "מבהירים מה רוצים להשיג ומה חשוב במיוחד.",
  },
  {
    value: "02",
    label: "בדיקת אפשרויות",
    description: "משווים גישות, תהליכים ומה כלול בפועל.",
  },
  {
    value: "03",
    label: "החלטה מושכלת",
    description: "בוחרים לפי התאמה, שקיפות ויכולת ליווי.",
  },
];

/** Clichés the model keeps writing, each with its plain replacement. */
export const BOILERPLATE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/בעולם המודרני/g, "בפועל"],
  [/בעידן הדיגיטלי/g, "היום"],
  [/אין ספק ש/g, ""],
  [/במאמר זה/g, "כאן"],
  [/לסיכום, ניתן לומר/g, "בשורה התחתונה"],
];

/** The `n`th (1-based) generic question that fills a FAQ shorter than four. */
export function fallbackFaqItem(n: number): FaqItem {
  return {
    question:
      n === 1
        ? "מאיפה מתחילים?"
        : n === 2
          ? "מה חשוב לבדוק לפני שמתקדמים?"
          : n === 3
            ? "איך יודעים שהבחירה מתאימה?"
            : "מתי כדאי להתייעץ עם איש מקצוע?",
    answer:
      n === 1
        ? "מתחילים מהצורך האמיתי, מהאילוצים ומהתוצאה הרצויה — ורק אחר כך בוחרים פתרון."
        : n === 2
          ? "בודקים תהליך עבודה, שקיפות, התאמה למצב שלכם ומה קורה אם משהו משתנה בדרך."
          : n === 3
            ? "כשיש התאמה ברורה לצורך, תיאום ציפיות, והסבר מובן על השלבים הבאים."
            : "כשהנושא מורכב, יש סיכון גבוה, או שאין מספיק בהירות כדי להחליט לבד.",
  };
}
