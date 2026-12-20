// The CRM columns webhook-google-analytics-sync creates on its table.

/** The CRM fields a Google Analytics sync table holds, in column order. */
export const GA_FIELDS = [
  { key: "date", name: "תאריך", type: "date", position: 0 },
  { key: "source_medium", name: "מקור / מדיום", type: "text", position: 1 },
  { key: "sessions", name: "Sessions", type: "number", position: 2 },
  { key: "users", name: "משתמשים", type: "number", position: 3 },
  { key: "new_users", name: "משתמשים חדשים", type: "number", position: 4 },
  { key: "pageviews", name: "צפיות בדפים", type: "number", position: 5 },
  { key: "bounce_rate", name: "אחוז נטישה", type: "number", position: 6 },
  {
    key: "avg_session_duration",
    name: "זמן ממוצע (שניות)",
    type: "number",
    position: 7,
  },
  {
    key: "pages_per_session",
    name: "דפים לביקור",
    type: "number",
    position: 8,
  },
  { key: "page_path", name: "נתיב דף", type: "text", position: 9 },
  { key: "page_title", name: "כותרת דף", type: "text", position: 10 },
  { key: "campaign", name: "קמפיין", type: "text", position: 11 },
  { key: "transactions", name: "עסקאות", type: "number", position: 12 },
  { key: "revenue", name: "הכנסות", type: "number", position: 13 },
  { key: "conversion_rate", name: "אחוז המרה", type: "number", position: 14 },
];
