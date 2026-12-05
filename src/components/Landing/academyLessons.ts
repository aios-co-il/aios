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
    slug: "lead-response-time",
    category: "sales",
    title: "ליד שמחכה הוא ליד שהולך",
    summary: "למה המהירות שבה עונים לליד שווה יותר מכל שיפור בקמפיין.",
    action:
      "תבדוק היום כמה זמן עבר בין הליד האחרון שנכנס לבין התשובה הראשונה שקיבל.",
    sections: [
      {
        heading: "הרגע שבו הליד הכי חם",
        paragraphs: [
          "מי שהשאיר פרטים עשה את זה כי משהו הציק לו עכשיו. באותו רגע הוא מחזיק את הטלפון ביד, חושב על הבעיה שלו, ומוכן לדבר.",
          "שעה אחר כך הוא כבר בפגישה, בארוחת ערב, או בשיחה עם המתחרה שענה לפניך. הליד לא נהיה פחות טוב. הוא פשוט המשיך הלאה.",
        ],
      },
      {
        heading: "הבעיה היא לא בך",
        paragraphs: [
          "אף בעל עסק לא יכול לענות לכל פנייה בתוך דקות. אתה אצל לקוח, בנסיעה, או סוף סוף בבית עם המשפחה.",
          "לכן השאלה היא לא איך תענה מהר יותר, אלא מי עונה כשאתה לא זמין.",
        ],
      },
      {
        heading: "מה עושים בפועל",
        paragraphs: [
          "קובעים תשובה ראשונה שיוצאת מיד, בוואטסאפ, בשם העסק: תודה שפנית, שאלה אחת שמקדמת את השיחה, ומתי חוזרים אליו.",
          "קובעים מי מקבל את הליד ומתי הוא חייב לחזור אליו, ומה קורה אם לא חזר.",
          "ומודדים. זמן התגובה הוא מספר שרואים בלוח, כמו עלות לליד.",
        ],
      },
      {
        heading: "איך זה נראה ב-AIOS",
        paragraphs: [
          "כל ליד נכנס למערכת מכל ערוץ, מקבל מענה ראשון אוטומטי, ונפתחת עליו משימה לאיש המכירות. אם אף אחד לא טיפל, המערכת מזכירה.",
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
