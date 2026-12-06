/** The homepage's proof and closing sections. */
import type { SectionOf } from "../section-types.ts";

/** MiniMe's short film. */
export const HOME_VIDEO: SectionOf<"video"> = {
  id: "minime",
  type: "video",
  hidden: false,
  props: {
    heading: {
      title: "אם הגעת לכאן,",
      subtitle: "אתה כבר מבין משהו.",
      body: `MiniMe מסביר ב-40 שניות איך מומחים וטכנולוגיה עובדים יחד, ולמה אחד בלי השני לא מספיק.`,
    },
    video: {
      src: "/landing/minime-explainer.mp4",
      poster: "/landing/minime-explainer.jpg",
      label: "MiniMe מסביר איך מומחים וטכנולוגיה עובדים יחד",
    },
  },
};

/** David, who runs the marketing and built the system he needed. */
export const HOME_FOUNDER: SectionOf<"founder"> = {
  id: "david",
  type: "founder",
  hidden: false,
  props: {
    image: {
      src: "/landing/founder.jpg",
      alt: "דוד, הבעלים של מרקטינג קפטן ומי שבנה את AIOS",
    },
    heading: {
      kicker: "מי עומד מאחורי זה",
      title: "קודם כל מנהלי שיווק.",
      subtitle: "את המערכת בנינו כי היינו צריכים אותה.",
      body: `אני דוד, הבעלים של מרקטינג קפטן. במשך שנים ניהלנו שיווק לעסקים, וראינו שוב ושוב את אותה בעיה: הכלים מפוזרים, הלידים נופלים בין הכיסאות, ובעל העסק נשאר לחבר הכול בעצמו.`,
    },
    paragraph:
      "אז בנינו את AIOS, קודם לעצמנו. היום הלקוחות שלנו מקבלים את שניהם: את הצוות שמנהל להם את השיווק, ואת המערכת שהצוות עובד עליה.",
    quote: {
      text: "דוד מנהל לי את הקמפיינים, את מועדון הלקוחות, את כל המעטפת. קפצנו פי שלוש במכירות.",
      author: "עמנואל · רקנטי",
    },
    link: { label: "מה הלקוחות מספרים ←", href: "/testimonials" },
  },
};

/** Three steps from the first call to a running operation. */
export const HOME_STEPS: SectionOf<"lines"> = {
  id: "workflow",
  type: "lines",
  hidden: false,
  props: {
    heading: { title: "איך מתחילים.", subtitle: "שלושה צעדים." },
    lines: [
      {
        title: "שיחת היכרות, 20 דקות",
        desc: "מבינים איך השיווק והמכירות שלך עובדים היום, ומה אפשר לשחרר ממך.",
      },
      {
        title: "תוכנית וחיבור",
        desc: "מנהל שיווק בונה תוכנית עבודה, ואנחנו מחברים את הערוצים שלך למערכת.",
      },
      {
        title: "זה רץ",
        desc: "הצוות מנהל, המערכת מבצעת, ואתה מקבל תמונה ברורה ומחליט על הכיוון.",
      },
    ],
    numbered: true,
    surface: "plain",
    divider: false,
    chips: {
      label: "למי זה מתאים:",
      items: [
        "עסקים קטנים ובינוניים",
        "קורסים ותוכניות ליווי",
        'נדל"ן',
        "שיווק השקעות",
        "מנהלי שיווק",
      ],
    },
  },
};

/** A quiet pointer to the partners page. */
export const HOME_PARTNERS: SectionOf<"banner"> = {
  id: "partners",
  type: "banner",
  hidden: false,
  props: {
    title: "סוכנות שיווק או יועץ עסקי?",
    text: "אנחנו מנהלים גם בשמך: המערכת במיתוג שלך, והצוות שלנו מאחורי הקלעים.",
    link: { label: "לעמוד השותפים ←", href: "/white-label" },
  },
};

/** Questions worth asking. */
export const HOME_FAQ: SectionOf<"faq"> = {
  id: "faq",
  type: "faq",
  hidden: false,
  props: {
    heading: { title: "שאלות", subtitle: "שכדאי לשאול." },
    items: [
      {
        question: "כבר יש לי קמפיינר. זה מתאים לי?",
        answer:
          "כן. אנחנו עובדים גם עם קמפיינרים קיימים. תפנה אותו אלינו: הוא ממשיך לנהל את הקמפיינים, ואנחנו נותנים את המערכת ואת ניהול השיווק שמחבר את הכול.",
      },
      {
        question: "מה זה ניהול שיווק במיקור חוץ?",
        answer:
          "במקום להעסיק מנהל שיווק במשרה מלאה, אתה מקבל מנהל שיווק וצוות מקצועי שעובדים בשבילך מבחוץ, עם תוכנית עבודה, אחריות על התוצאות ומערכת אחת שמרכזת הכול.",
      },
      {
        question: "אפשר לקבל רק את המערכת, או רק את הניהול?",
        answer:
          "השילוב הוא העניין. הטכנולוגיה חוסכת את העבודה הידנית, ובעלי המקצוע דואגים שהיא עובדת בכיוון הנכון. לכן הם מגיעים יחד.",
      },
      {
        question: "מה אני צריך לעשות בעצמי?",
        answer:
          "לאשר כיוון, לענות לנו כשצריך החלטה, ולהגיע לפגישת המעקב. את השאר אנחנו מנהלים.",
      },
      {
        question: "כמה זה עולה?",
        answer:
          "מתחילים בחינם, ומקבלים תוכנית להגדלת העסק פי עשר בזמן קצר, בלי לעבוד קשה יותר.",
      },
    ],
  },
};
