/** The first demo modules of the homepage's system section. Their names are invented. */
import type { SectionOf } from "../section-types.ts";

/** Leads, chat, automations, dashboards and tasks. */
export const HOME_MODULES_START: SectionOf<"system">["props"]["modules"] = [
  {
    key: "leads",
    label: "לידים ו-CRM",
    question: "מה קורה כשנכנס ליד?",
    answer:
      "הוא נקלט, משויך לאיש מכירות ומקבל סטטוס. כל ההיסטוריה שלו נשמרת בכרטיס אחד.",
    mockTitle: "לידים",
    mock: {
      kind: "rows",
      rows: [
        { lead: "avatar", title: "דנה לוי", meta: "פייסבוק", pill: "חדש" },
        {
          lead: "avatar",
          title: "יואב כהן",
          meta: "גוגל",
          pill: "נשלחה הודעה",
        },
        {
          lead: "avatar",
          title: "מיכל אברהם",
          meta: "דף נחיתה",
          pill: "פגישה נקבעה",
        },
        { lead: "avatar", title: "רון שגיא", meta: "וואטסאפ", pill: "נסגר" },
      ],
    },
  },
  {
    key: "chat",
    label: "וואטסאפ וצ'אט",
    question: "ומי עונה לו?",
    answer:
      "המערכת שולחת מענה ראשון מיד, וכל השיחות עם הלקוחות מרוכזות במקום אחד.",
    mockTitle: "צ'אט וואטסאפ",
    mock: {
      kind: "chat",
      bubbles: [
        { text: "היי, ראיתי את המודעה. אפשר פרטים?", mine: false },
        { text: "היי דנה! בשמחה. מתי נוח לך לשיחה קצרה?", mine: true },
        { text: "מחר בעשר", mine: false },
        { text: "מעולה, קבעתי ביומן ושלחתי זימון", mine: true },
      ],
      note: "נשלח אוטומטית · משימת המשך נפתחה",
    },
  },
  {
    key: "automations",
    label: "אוטומציות",
    question: "מה זה אומר, אוטומציות?",
    answer: "תהליכים שרצים לבד. מגדירים פעם אחת מה קורה אחרי מה, ומדליקים.",
    mockTitle: "אוטומציות",
    mock: {
      kind: "rows",
      rows: [
        {
          lead: "toggle",
          title: "ליד חדש מפייסבוק",
          sub: "ליד נוצר ← הודעת וואטסאפ ← משימה",
        },
        {
          lead: "toggle",
          title: "ברוכים הבאים ללקוח",
          sub: "לקוח נוסף ← הודעה ← הסכם לחתימה",
        },
        {
          lead: "toggle",
          title: "תזכורת לפני פגישה",
          sub: "יום לפני ← הודעה ללקוח",
        },
        {
          lead: "toggle",
          title: "ליד שלא נענה",
          sub: "אחרי 24 שעות ← התראה לאיש המכירות",
        },
      ],
    },
  },
  {
    key: "dashboards",
    label: "דשבורדים ודוחות",
    question: "איך אני יודע מה עובד?",
    answer: "דשבורד אחד עם המספרים מכל הערוצים, שאפשר לשתף גם עם הלקוח.",
    mockTitle: "דשבורד",
    mock: {
      kind: "stats",
      kpis: [
        { label: "לידים החודש", value: "128" },
        { label: "פגישות", value: "31" },
        { label: "עלות לליד", value: "₪42" },
      ],
      bars: [38, 52, 47, 66, 61, 78, 72, 92],
      barsLabel: "לידים לפי שבוע",
    },
  },
  {
    key: "tasks",
    label: "משימות וצוות",
    question: "מי עושה מה?",
    answer: "לכל משימה יש אחראי ותאריך, לצד יומן, צ'אט צוות ושעון נוכחות.",
    mockTitle: "משימות",
    mock: {
      kind: "rows",
      rows: [
        {
          lead: "done",
          title: "לשלוח הצעת מחיר לסטודיו אור",
          meta: "היום",
          pill: "נועה",
        },
        {
          lead: "todo",
          title: "פולואפ לליד מאתמול",
          meta: "היום",
          pill: "יובל",
        },
        {
          lead: "todo",
          title: "לאשר קריאייטיב לקמפיין",
          meta: "מחר",
          pill: "דוד",
        },
        {
          lead: "todo",
          title: "פגישת מעקב חודשית",
          meta: "יום ג'",
          pill: "נועה",
        },
      ],
    },
  },
];
