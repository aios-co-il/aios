import type { ModuleMockData } from "./moduleMockTypes";
import { OPERATIONS_MOCKS } from "./operationsMocks";
import { SALES_MOCKS } from "./salesMocks";

export interface SystemModule {
  key: string;
  label: string;
  /** What a business owner would ask about this module. */
  question: string;
  answer: string;
  mockTitle: string;
  mock: ModuleMockData;
}

export const SYSTEM_MODULES: Array<SystemModule> = [
  {
    key: "leads",
    label: "לידים ו-CRM",
    question: "מה קורה כשנכנס ליד?",
    answer:
      "הוא נקלט, משויך לאיש מכירות ומקבל סטטוס. כל ההיסטוריה שלו נשמרת בכרטיס אחד.",
    mockTitle: "לידים",
    mock: SALES_MOCKS.leads,
  },
  {
    key: "chat",
    label: "וואטסאפ וצ'אט",
    question: "ומי עונה לו?",
    answer:
      "המערכת שולחת מענה ראשון מיד, וכל השיחות עם הלקוחות מרוכזות במקום אחד.",
    mockTitle: "צ'אט וואטסאפ",
    mock: SALES_MOCKS.chat,
  },
  {
    key: "automations",
    label: "אוטומציות",
    question: "מה זה אומר, אוטומציות?",
    answer: "תהליכים שרצים לבד. מגדירים פעם אחת מה קורה אחרי מה, ומדליקים.",
    mockTitle: "אוטומציות",
    mock: SALES_MOCKS.automations,
  },
  {
    key: "dashboards",
    label: "דשבורדים ודוחות",
    question: "איך אני יודע מה עובד?",
    answer: "דשבורד אחד עם המספרים מכל הערוצים, שאפשר לשתף גם עם הלקוח.",
    mockTitle: "דשבורד",
    mock: OPERATIONS_MOCKS.dashboards,
  },
  {
    key: "tasks",
    label: "משימות וצוות",
    question: "מי עושה מה?",
    answer: "לכל משימה יש אחראי ותאריך, לצד יומן, צ'אט צוות ושעון נוכחות.",
    mockTitle: "משימות",
    mock: OPERATIONS_MOCKS.tasks,
  },
  {
    key: "recordings",
    label: "הקלטות שיחות",
    question: "מה נאמר בשיחת המכירה?",
    answer:
      "השיחות מתועדות ומתומללות, כדי לדעת מה באמת נאמר ואיפה אפשר להשתפר.",
    mockTitle: "הקלטות שיחות",
    mock: SALES_MOCKS.recordings,
  },
  {
    key: "signatures",
    label: "חתימה דיגיטלית",
    question: "איך סוגרים עסקה?",
    answer: "ההסכם נשלח ללקוח ונחתם מהטלפון. רואים מתי נפתח ומתי נחתם.",
    mockTitle: "חתימה דיגיטלית",
    mock: SALES_MOCKS.signatures,
  },
  {
    key: "seo",
    label: "SEO ותוכן",
    question: "ומה עם גוגל?",
    answer: "מעקב מיקומים לפי מילות מפתח, ופרסום מאמרים לאתרים.",
    mockTitle: "מעקב מיקומים",
    mock: OPERATIONS_MOCKS.seo,
  },
  {
    key: "finance",
    label: "כספים",
    question: "כמה נשאר לי בסוף החודש?",
    answer: "הכנסות, הוצאות ורווח במבט אחד, עם הנהלת חשבונות וניהול תזרים.",
    mockTitle: "כספים ותזרים",
    mock: OPERATIONS_MOCKS.finance,
  },
];
