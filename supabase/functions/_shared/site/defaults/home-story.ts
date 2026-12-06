/** The homepage's opening sections. */
import type { SectionOf } from "../section-types.ts";

/** Headline, calls to action and MiniMe resting. */
export const HOME_HERO: SectionOf<"hero"> = {
  id: "top",
  type: "hero",
  hidden: false,
  props: {
    title: {
      lines: [
        [{ text: "בונים עסק", accent: false }],
        [
          { text: "שנותן לך ", accent: false },
          { text: "חופש", accent: true },
        ],
      ],
      dot: true,
    },
    lead: "מערכת הפעלה לשיווק ומכירות מבוססת בינה מלאכותית,",
    leadStrong: "מנוהלת על ידי בעלי מקצוע.",
    talkLabel: "בוא נדבר על העסק שלך",
    secondary: { label: "תראה איך זה עובד", href: "#system" },
    points: [
      "הלידים מטופלים גם כשאתה לא ליד הטלפון",
      "השיווק רץ גם כשאתה בחופשה",
      "אנשי מקצוע אחראים על התוצאות",
    ],
    image: {
      src: "/landing/minime-relax.png",
      alt: "MiniMe נח על כיסא נוח בזמן שהמערכת עובדת",
    },
    cards: [
      "ליד חדש טופל",
      "הודעת וואטסאפ נשלחה",
      "הדשבורד התעדכן",
      "פגישה נקבעה ביומן",
    ],
    integrations: {
      label: "מתחבר למה שכבר יש לך:",
      items: [
        "Facebook",
        "Google Ads",
        "WhatsApp",
        "Gmail",
        "Google Calendar",
        "Zoom",
        "WooCommerce",
        "WordPress",
      ],
    },
  },
};

/** The owner's day today. */
export const HOME_PROBLEM: SectionOf<"lines"> = {
  id: "why",
  type: "lines",
  hidden: false,
  props: {
    heading: {
      title: "הקמת עסק שיעבוד בשבילך.",
      subtitle: "אז למה אתה עובד בשבילו?",
    },
    lines: [
      {
        title: "רודף אחרי לידים",
        desc: "עונה להודעות בערב, מחזיר טלפונים בין פגישות, ושוכח את מי שהשאיר פרטים אתמול.",
      },
      {
        title: "מנהל ספקים במקום עסק",
        desc: "קמפיינר, מעצב, בונה אתרים, מי שכותב. כל אחד עושה את שלו, ואתה מחבר ביניהם.",
      },
      {
        title: "לא יודע מה באמת עובד",
        desc: "המספרים מפוזרים בעשר מערכות, והתמונה המלאה מגיעה רק בסוף החודש, אם בכלל.",
      },
    ],
    numbered: false,
    surface: "card",
    divider: false,
  },
};

/** The offer: marketing professionals and the system, sold as one. */
export const HOME_TOGETHER: SectionOf<"columns"> = {
  id: "together",
  type: "columns",
  hidden: false,
  props: {
    heading: {
      kicker: "ניהול שיווק במיקור חוץ",
      title: "טכנולוגיה וניהול שיווק.",
      subtitle: "ביחד. לא אחד בלי השני.",
      body: `תוכנה לבד משאירה אותך להפעיל אותה. מנהל שיווק לבד עובד בלי כלים. אנחנו נותנים את שניהם: מחלקת שיווק שלמה שעובדת בשבילך מבחוץ, על מערכת אחת שבנינו בעצמנו.`,
    },
    columns: [
      {
        title: "בעלי המקצוע",
        points: [
          "מנהל שיווק שמכיר את העסק שלך ואחראי על התוצאות",
          "אסטרטגיה, קמפיינים, SEO ו-GEO, דיוור וסושיאל",
          "פגישת מעקב קבועה ותוכנית עבודה ברורה",
          "עובדים גם עם הקמפיינר שכבר יש לך",
        ],
      },
      {
        title: "המערכת",
        points: [
          "כל ליד נקלט, מקבל מענה ומתועד לבד",
          "וואטסאפ, משימות ותזכורות יוצאים אוטומטית",
          "דשבורד חי, בלי לחכות לסוף החודש",
          "MiniMe: עוזר אישי שמזכיר, מסכם ומבצע",
        ],
      },
    ],
    surface: "contrast",
  },
};
