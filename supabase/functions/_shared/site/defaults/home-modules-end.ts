/** The last demo modules of the homepage's system section. Their names are invented. */
import type { SectionOf } from "../section-types.ts";

/** Recordings, signatures, SEO and finance. */
export const HOME_MODULES_END: SectionOf<"system">["props"]["modules"] = [
  {
    key: "recordings",
    label: "הקלטות שיחות",
    question: "מה נאמר בשיחת המכירה?",
    answer:
      "השיחות מתועדות ומתומללות, כדי לדעת מה באמת נאמר ואיפה אפשר להשתפר.",
    mockTitle: "הקלטות שיחות",
    mock: {
      kind: "rows",
      rows: [
        {
          lead: "play",
          title: "שיחה עם דנה לוי",
          sub: "שיחת מכירה ראשונה",
          meta: "07:42",
          pill: "תומלל",
        },
        {
          lead: "play",
          title: "שיחה עם יואב כהן",
          sub: "בירור צרכים",
          meta: "12:15",
          pill: "תומלל",
        },
        {
          lead: "play",
          title: "שיחה עם קליניקת גל",
          sub: "שיחת סגירה",
          meta: "05:03",
          pill: "תומלל",
        },
      ],
      note: 'תמלול: "...אז מה שחשוב לי זה שיחזרו ללקוחות באותו יום..."',
    },
  },
  {
    key: "signatures",
    label: "חתימה דיגיטלית",
    question: "איך סוגרים עסקה?",
    answer: "ההסכם נשלח ללקוח ונחתם מהטלפון. רואים מתי נפתח ומתי נחתם.",
    mockTitle: "חתימה דיגיטלית",
    mock: {
      kind: "document",
      title: "הסכם שירות · סטודיו אור",
      signer: "דנה לוי",
      rows: [
        { lead: "done", title: "נשלח ללקוח", meta: "10:02" },
        { lead: "done", title: "נפתח", meta: "10:05" },
        { lead: "done", title: "נחתם", meta: "10:11" },
      ],
    },
  },
  {
    key: "seo",
    label: "SEO ותוכן",
    question: "ומה עם גוגל?",
    answer: "מעקב מיקומים לפי מילות מפתח, ופרסום מאמרים לאתרים.",
    mockTitle: "מעקב מיקומים",
    mock: {
      kind: "rows",
      rows: [
        {
          title: "סטודיו לקרמיקה בחיפה",
          meta: "מיקום 3",
          value: "▲ 4",
          tone: "up",
        },
        {
          title: "קורס קרמיקה למתחילים",
          meta: "מיקום 5",
          value: "▲ 2",
          tone: "up",
        },
        {
          title: "סדנת קרמיקה זוגית",
          meta: "מיקום 8",
          value: "▲ 6",
          tone: "up",
        },
        {
          title: "חוג קרמיקה לילדים",
          meta: "מיקום 11",
          value: "▲ 1",
          tone: "up",
        },
      ],
    },
  },
  {
    key: "finance",
    label: "כספים",
    question: "כמה נשאר לי בסוף החודש?",
    answer: "הכנסות, הוצאות ורווח במבט אחד, עם הנהלת חשבונות וניהול תזרים.",
    mockTitle: "כספים ותזרים",
    mock: {
      kind: "stats",
      kpis: [
        { label: "הכנסות", value: "₪70,300", tone: "up" },
        { label: "הוצאות", value: "₪20,200", tone: "down" },
        { label: "רווח", value: "₪50,100", tone: "up" },
      ],
      rows: [
        {
          title: "סטודיו אור",
          meta: "ריטיינר חודשי",
          value: "+₪6,500",
          tone: "up",
        },
        { title: "ספק מדיה", meta: "פרסום", value: "-₪3,200", tone: "down" },
        { title: "קליניקת גל", meta: "הקמה", value: "+₪4,000", tone: "up" },
      ],
    },
  },
];
