export interface LessonSection {
  heading: string;
  paragraphs: Array<string>;
}

/** The academy's shelves, in the order the page shows them. */
export const ACADEMY_CATEGORIES = [
  { key: "marketing", label: "שיווק" },
  { key: "sales", label: "מכירות" },
  { key: "system", label: "שימוש במערכת" },
] as const;

export type AcademyCategoryKey = (typeof ACADEMY_CATEGORIES)[number]["key"];

export interface AcademyLesson {
  category: AcademyCategoryKey;
  /** URL segment, and the file stem under `/academy/` (`<slug>.mp4`, `.jpg`). */
  slug: string;
  title: string;
  /** One line under the title, in the list and on the lesson page. */
  summary: string;
  /** The single thing to do after the lesson. */
  action: string;
  sections: Array<LessonSection>;
}

/** MiniMe's lessons, newest last; each one is a short video and an article. */
export const ACADEMY_LESSONS: Array<AcademyLesson> = [
  {
    slug: "follow-up",
    category: "sales",
    title: "כמה פעמים צריך לחזור לליד?",
    summary:
      "יותר ממה שנעים לך. רוב העסקאות נסגרות אחרי שרוב בעלי העסקים כבר ויתרו.",
    action:
      "תפתח את רשימת הלידים של החודש האחרון, ותספור לכמה מהם חזרת יותר משלוש פעמים.",
    sections: [
      {
        heading: "התשובה הקצרה",
        paragraphs: [
          "לפחות חמש פעמים, ובדרך כלל יותר. גרנט קרדון, מאנשי המכירות המוכרים בעולם, מלמד ש-80% מהעסקאות נסגרות בין הפנייה החמישית ל-12, ורק 2% נסגרות בפנייה הראשונה.",
          "באותה נשימה הוא מלמד שכמעט חצי מאנשי המכירות לא חוזרים ללקוח אפילו פעם אחת. הפער בין שני המספרים האלה הוא הכסף שנשאר על השולחן.",
        ],
      },
      {
        heading: "הסיפור של יוסי",
        paragraphs: [
          "ליוסי יש עסק לשיפוצים, והוא טוב במה שהוא עושה. ביום ראשון נכנס אליו ליד. הוא התקשר, שלח הצעת מחיר וחיכה. ביום שלישי שלח הודעה: רק בודק אם ראית. לא קיבל תשובה, אמר לעצמו שהלקוח לא רציני, והמשיך הלאה.",
          "שלושה שבועות אחר כך הוא עבר ליד הבית של אותו לקוח. שיפצו שם, עם קבלן אחר.",
          "הלקוח לא אמר ליוסי לא. הוא פשוט היה עסוק בחיים שלו. מי שקיבל את העבודה לא היה הקבלן הכי טוב, אלא זה שעוד היה שם בשיחה השביעית.",
        ],
      },
      {
        heading: "למה אנחנו מוותרים",
        paragraphs: [
          "משתי סיבות: אין זמן, ולא נעים. אחרי שתי פניות בלי תשובה אנחנו מרגישים נודניקים, ומעדיפים להאמין שהלקוח לא מעוניין.",
          "אבל פולואפ הוא לא נדנוד. הוא שירות. הלקוח ביקש הצעה כי יש לו בעיה, והבעיה לא נעלמה רק כי הוא לא ענה להודעה.",
        ],
      },
      {
        heading: "איך בונים שיטת פולואפ",
        paragraphs: [
          "פולואפ לא יכול להיות תלוי בזיכרון שלך. קובעים מראש שלושה דברים: מתי חוזרים, באיזה ערוץ, ומה אומרים בכל פעם.",
          "ובכל פנייה מביאים משהו חדש: תשובה לשאלה שעלתה, דוגמה מעבודה דומה, או מועד שמתפנה. הודעה של נו, החלטת? היא לא פולואפ.",
          "ב-AIOS כל ליד מקבל רצף פניות קבוע ומשימה לאיש המכירות, והמערכת מזכירה כשמגיע הזמן לפנייה הבאה.",
        ],
      },
      {
        heading: "הערה על המספרים",
        paragraphs: [
          "המספרים כאן הם אלה שגרנט קרדון מלמד, והם מסתובבים בעולם המכירות כבר עשרות שנים. אין מאחוריהם מחקר עדכני אחד שאפשר להצביע עליו, אז קח אותם ככיוון ולא כמדע מדויק. את הכיוון עצמו קל לבדוק אצלך: כמה עסקאות סגרת בפנייה הראשונה, וכמה אחרי החמישית.",
        ],
      },
    ],
  },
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
