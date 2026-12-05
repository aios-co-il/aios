import type { ModuleMockData } from "./moduleMockTypes";

/** Demo screens for the modules that run and measure the business. */
export const OPERATIONS_MOCKS = {
  dashboards: {
    kind: "stats",
    kpis: [
      { label: "לידים החודש", value: "128" },
      { label: "פגישות", value: "31" },
      { label: "עלות לליד", value: "₪42" },
    ],
    bars: [38, 52, 47, 66, 61, 78, 72, 92],
    barsLabel: "לידים לפי שבוע",
  },
  tasks: {
    kind: "rows",
    rows: [
      {
        lead: "done",
        title: "לשלוח הצעת מחיר לסטודיו אור",
        meta: "היום",
        pill: "נועה",
      },
      { lead: "todo", title: "פולואפ לליד מאתמול", meta: "היום", pill: "יובל" },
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
  seo: {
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
      { title: "סדנת קרמיקה זוגית", meta: "מיקום 8", value: "▲ 6", tone: "up" },
      {
        title: "חוג קרמיקה לילדים",
        meta: "מיקום 11",
        value: "▲ 1",
        tone: "up",
      },
    ],
  },
  finance: {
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
} satisfies Record<string, ModuleMockData>;
