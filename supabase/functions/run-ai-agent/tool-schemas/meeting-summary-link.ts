/** The public link of a meeting's summary, for a WhatsApp draft a person approves. */
export const meetingSummaryLinkTools = [
  {
    name: "create_meeting_summary_link",
    description:
      "קישור לסיכום פגישה ולמשימות שלה, עם טיוטת הודעה לוואטסאפ. לא שולח כלום. בלי recording_id מחזיר את הפגישות האחרונות שיש להן סיכום (אפשר לסנן לפי לקוח או שם); עם recording_id פותח את הקישור הציבורי של הפגישה ומחזיר link ו-draft. מראים את הטיוטה ושולחים עם send_message רק אחרי אישור. רק מכלי ה-MCP.",
    parameters: {
      type: "object",
      properties: {
        recording_id: { type: "string", description: "מזהה ההקלטה" },
        client_id: { type: "string", description: "סינון לפי לקוח" },
        search: { type: "string", description: "חיפוש בשם הפגישה" },
      },
    },
  },
];
