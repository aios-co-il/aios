import { leadMutationTools } from "../lead-tool-schemas.ts";

export const clientMutationsTools = [
  {
    name: "create_client",
    description: "יצירת לקוח חדש במערכת",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "שם העסק/לקוח" },
        contact_name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        agency_id: { type: "string", description: "מזהה סוכנות (אופציונלי)" },
        notes: { type: "string" },
        open_anyway: {
          type: "boolean",
          description:
            "true רק אחרי שהכלי ענה שקיים לקוח דומה והמבקש אישר לפתוח לקוח נוסף",
        },
        request_assignment: {
          type: "boolean",
          description:
            "true רק אחרי שהכלי ענה שקיים לקוח שאין למבקש הרשאה לראות, והמבקש ביקש שישייכו אותו אליו. לא נפתח לקוח; הבקשה נשלחת לאישור בעלי הארגון",
        },
      },
      required: ["name"],
    },
  },
  {
    name: "update_client",
    description: "עדכון פרטי לקוח קיים",
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string" },
        name: { type: "string" },
        contact_name: { type: "string" },
        phone: { type: "string" },
        email: { type: "string" },
        status: { type: "string", enum: ["active", "inactive", "lead"] },
        notes: { type: "string" },
        follow_up_date: {
          type: "string",
          description: "תאריך לדבר עם הלקוח בפורמט YYYY-MM-DD",
        },
        start_date: {
          type: "string",
          description:
            "תאריך התחלת עבודה בפורמט YYYY-MM-DD; null או מחרוזת ריקה מנקים את השדה",
        },
        end_date: {
          type: "string",
          description:
            "תאריך סיום עבודה בפורמט YYYY-MM-DD; null או מחרוזת ריקה מנקים את השדה",
        },
      },
      required: ["client_id"],
    },
  },
  {
    name: "update_client_status",
    description: "עדכון סטטוס לקוח",
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string" },
        status: { type: "string", enum: ["active", "inactive", "lead"] },
      },
      required: ["client_id", "status"],
    },
  },
  {
    name: "set_campaign_table_active",
    description:
      "סימון טבלת קמפיין כפעילה/כבויה (crm_tables.campaign_active). השתמשי כשאומרים לך שקמפיין של לקוח הופסק או חזר לפעול — בדיקות דופק ובדיקות חיבורים מדווחות רק על טבלאות שמסומנות פעילות. זיהוי לפי client_id (כל טבלאות הקמפיינים של הלקוח), table_id מדויק, או table_name (חיפוש חלקי).",
    parameters: {
      type: "object",
      properties: {
        client_id: { type: "string" },
        table_id: { type: "string" },
        table_name: {
          type: "string",
          description: "שם או slug של הטבלה (חיפוש חלקי)",
        },
        active: {
          type: "boolean",
          description:
            "true=הקמפיין פעיל ומדווחים עליו, false=כבוי ולא מדווחים",
        },
      },
      required: ["active"],
    },
  },
  ...leadMutationTools,
];
