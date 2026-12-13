/** Report schedules: the client reports the scheduled-report-worker sends (report_schedules). */
export const reportScheduleTools = [
  {
    name: "list_report_schedules",
    description:
      "הדוחות המתוזמנים של הארגון (דוחות טבלה ודשבורד שנשלחים ללקוחות בוואטסאפ או במייל): לקוח, דוח, תדירות, מתי השליחה הבאה, ערוצים וקבוצה. אפשר לסנן לפי לקוח.",
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string", description: "מזהה לקוח (לא חובה)" },
      },
    },
  },
  {
    name: "send_report_now",
    description:
      "שליחת דוח מתוזמן קיים עכשיו, בלי לחכות למועד שלו: הדוח יוצא כמו בתזמון (קישור לדוח, מהקו של התזמון) תוך כמה דקות, ונרשם בלוג השליחות. מזהה התזמון מ-list_report_schedules. רק מכלי ה-MCP, ורק אחרי אישור.",
    parameters: {
      type: "object",
      properties: {
        schedule_id: { type: "string" },
      },
      required: ["schedule_id"],
    },
  },
  {
    name: "create_report_schedule",
    description:
      "יצירת תזמון לדוח טבלה של לקוח, כמו בכפתור התזמון בטבלה: שבועי או חודשי, בשעה קבועה, לקבוצת הוואטסאפ של הלקוח (או לקבוצה מ-list_wa_groups). אחרי היצירה אפשר send_report_now. רק מכלי ה-MCP, ורק אחרי אישור.",
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string" },
        table_id: { type: "string", description: "מזהה טבלת הדוח" },
        frequency: { type: "string", enum: ["weekly", "monthly"] },
        day_of_week: {
          type: "integer",
          description: "שבועי: 0 ראשון עד 6 שבת",
        },
        day_of_month: { type: "integer", description: "חודשי: 1 עד 28" },
        send_time: {
          type: "string",
          description: "שעה בפורמט HH:MM, ברירת מחדל 09:00",
        },
        whatsapp_group_id: {
          type: "string",
          description: "id של קבוצה מ-list_wa_groups; בלי: קבוצת הלקוח",
        },
        message: { type: "string", description: "טקסט שמעל הקישור (לא חובה)" },
        enabled: { type: "boolean", description: "ברירת מחדל true" },
      },
      required: ["client_id", "table_id", "frequency"],
    },
  },
  {
    name: "preview_report_picture",
    description:
      "תמונה של דוח טבלה לתצוגה מקדימה לפני שליחה, בלי לשלוח כלום: עם table_id מצלם את קישור השיתוף הפעיל של הטבלה ומחזיר run_id; קוראים שוב עם run_id אחרי כ-15 שניות ומקבלים image_url (קישור חתום לשעה). טבלה בלי קישור שיתוף פעיל נדחית.",
    parameters: {
      type: "object",
      properties: {
        table_id: { type: "string", description: "מזהה טבלת הדוח" },
        run_id: {
          type: "string",
          description: "מזהה הצילום מהקריאה הקודמת",
        },
      },
    },
  },
];
