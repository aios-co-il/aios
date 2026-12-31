export const whatsappTools = [
  {
    name: "create_whatsapp_instance",
    description:
      "פתיחת קו וואטסאפ חדש (instance) בשער של AIOS, בארגון הנוכחי, למשל עבור לקוח או קמפיינר. מחזיר integrationId. הקו כבוי עד הסריקה ונדלק לבד אחריה. מיד אחרי הפתיחה לקרוא ל-get_whatsapp_qr_link כדי לקבל קישור סריקה. פתיחה חוזרת באותו שם לפני הסריקה מחזירה את אותו קו. לבעלים ולמנהלים בלבד.",
    parameters: {
      type: "object",
      properties: {
        displayName: {
          type: "string",
          description: 'שם תצוגה לחיבור (לדוגמה: "יוסי - עסק")',
        },
        countryCode: {
          type: "string",
          description: "קידומת מדינה (ברירת מחדל: 972 לישראל)",
        },
      },
      required: ["displayName"],
    },
  },
  {
    name: "get_whatsapp_qr_link",
    description:
      "קישור לעמוד עם קוד QR לחיבור הטלפון לקו וואטסאפ של הארגון. מחזיר qrUrl ואת מועד התפוגה (expiresAt), או alreadyConnected אם הקו כבר מחובר. מי שמחזיק בקישור מחבר את הטלפון שלו לקו, לכן לשלוח אותו רק למי שהמשתמש ביקש, בהודעה פרטית ולא בקבוצה: ב-send_whatsapp_via_gateway למספר של הלקוח, או ב-send_message_to_campaigner לקמפיינר. לבעלים ולמנהלים בלבד.",
    parameters: {
      type: "object",
      properties: {
        integrationId: {
          type: "string",
          description:
            "מזהה האינטגרציה (מ-create_whatsapp_instance או מ-list_integrations)",
        },
      },
      required: ["integrationId"],
    },
  },
  {
    name: "get_whatsapp_status",
    description:
      "בדיקת סטטוס חיבור WhatsApp של קו, גם אחרי ששלחת קישור סריקה. מחזיר CONNECTED/DISCONNECTED/QR_READY ומספר הטלפון אם מחובר.",
    parameters: {
      type: "object",
      properties: {
        integrationId: { type: "string", description: "מזהה האינטגרציה" },
      },
      required: ["integrationId"],
    },
  },
  {
    name: "send_whatsapp_via_gateway",
    description:
      "שליחת הודעת WhatsApp לכל מספר (גם למשתמש עצמו או לאיש קשר פרטי) דרך קו הוואטסאפ של הארגון. בלי integrationId נשלח מקו ה-manus_wa הפעיל של הארגון.",
    parameters: {
      type: "object",
      properties: {
        integrationId: {
          type: "string",
          description:
            "מזהה קו manus_wa מסוים (לא חובה; בלי זה נשלח מהקו הפעיל של הארגון)",
        },
        phone: { type: "string", description: "מספר טלפון (עם או בלי קידומת)" },
        message: { type: "string", description: "תוכן ההודעה" },
        files: {
          type: "array",
          items: { type: "string" },
          maxItems: 4,
          description:
            "עד 4 תמונות, סרטונים, קובצי קול או PDF שיישלחו אחרי הטקסט, עד 16MB כל אחד: קישורי https שנפתחים בלי התחברות",
        },
      },
      required: ["phone", "message"],
    },
  },
  {
    name: "send_whatsapp_list",
    description:
      "שליחת אותה הודעת וואטסאפ לרשימת מספרים מקו הארגון. זה הכלי לכל שליחה ליותר מ-3 אנשים, במקום לקרוא שוב ושוב ל-send_whatsapp_via_gateway. לפני הקריאה מציגים למשתמש את הנוסח ואת מספר הנמענים ומקבלים אישור אחד לכל הרשימה. המערכת שולחת ברקע במרווח אקראי של 5 עד 20 שניות, עד 100 ביום לקו, ומדלגת על מי שכבר קיבל את אותו נוסח או ביקש הסרה. לכל הודעה מתווספת שורת הסרה. זמין רק מחיבור Claude.",
    parameters: {
      type: "object",
      properties: {
        phones: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 500,
          description: "כל המספרים בקריאה אחת. מספרים ישראליים בלבד",
        },
        message: { type: "string", description: "תוכן ההודעה" },
        name: { type: "string", description: "שם לרשימה (לא חובה)" },
        integrationId: {
          type: "string",
          description:
            "מזהה קו manus_wa מסוים (לא חובה; בלי זה נשלח מהקו הפעיל של הארגון)",
        },
      },
      required: ["phones", "message"],
    },
  },
  {
    name: "delegate_to_github_agent",
    description:
      "האצלת בעיה טכנית/באג במערכת לסוכן הגיטהאב לאבחון או תיקון. השתמש כשמדווחים על תקלה במערכת או באג בקוד.",
    parameters: {
      type: "object",
      properties: {
        message: { type: "string", description: "תיאור הבעיה/הבקשה הטכנית" },
        action: {
          type: "string",
          enum: [
            "chat_support",
            "analyze_error",
            "fix_code",
            "check_permissions",
          ],
          description: "ברירת מחדל: chat_support",
        },
      },
      required: ["message"],
    },
  },
];
