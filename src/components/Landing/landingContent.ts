export const WHATSAPP_URL =
  "https://wa.me/972507677613?text=" +
  encodeURIComponent("שלום, הגעתי מאתר AIOS ואשמח לשמוע פרטים.");

/** The line every AIOS page and video closes on. */
export const TAGLINE = "בונים עסק שנותן לך חופש";

export interface LandingLink {
  to: string;
  label: string;
}

export const NAV_LINKS: Array<LandingLink> = [
  { to: "/#together", label: "הגישה" },
  { to: "/#system", label: "המערכת" },
  { to: "/#workflow", label: "איך מתחילים" },
  { to: "/academy", label: "אקדמיה" },
  { to: "/testimonials", label: "המלצות" },
  { to: "/white-label", label: "לסוכנויות ויועצים" },
];

export const FOOTER_LINKS: Array<LandingLink> = [
  { to: "/academy", label: "אקדמיה" },
  { to: "/testimonials", label: "המלצות" },
  { to: "/white-label", label: "לסוכנויות ויועצים" },
  { to: "/#faq", label: "שאלות ותשובות" },
  { to: "/privacy", label: "מדיניות פרטיות" },
  { to: "/terms", label: "תנאי שימוש" },
];

export const HERO_POINTS = [
  "הלידים מטופלים גם כשאתה לא ליד הטלפון",
  "השיווק רץ גם כשאתה בחופשה",
  "אנשי מקצוע אחראים על התוצאות",
];

export const INTEGRATIONS = [
  "Facebook",
  "Google Ads",
  "WhatsApp",
  "Gmail",
  "Google Calendar",
  "Zoom",
  "WooCommerce",
  "WordPress",
];

export interface LandingLine {
  title: string;
  desc: string;
}

export const PROBLEMS: Array<LandingLine> = [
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
];

export const TEAM_POINTS = [
  "מנהל שיווק שמכיר את העסק שלך ואחראי על התוצאות",
  "אסטרטגיה, קמפיינים, SEO ו-GEO, דיוור וסושיאל",
  "פגישת מעקב קבועה ותוכנית עבודה ברורה",
  "עובדים גם עם הקמפיינר שכבר יש לך",
];

export const SYSTEM_POINTS = [
  "כל ליד נקלט, מקבל מענה ומתועד לבד",
  "וואטסאפ, משימות ותזכורות יוצאים אוטומטית",
  "דשבורד חי, בלי לחכות לסוף החודש",
  "MiniMe: עוזר אישי שמזכיר, מסכם ומבצע",
];

export const MORE_MODULES = [
  "דיוור",
  "דפי נחיתה",
  "סושיאל",
  "ספקים",
  "קליטת לקוחות",
  "סוכני AI",
];

export const START_STEPS: Array<LandingLine> = [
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
];

export const AUDIENCES = [
  "עסקים קטנים ובינוניים",
  "קורסים ותוכניות ליווי",
  'נדל"ן',
  "שיווק השקעות",
  "מנהלי שיווק",
];

export interface LandingFaq {
  question: string;
  answer: string;
}

export const HOME_FAQS: Array<LandingFaq> = [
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
];
