/** Lets Lilo and the coding agents hand AIOS a recording and read its transcript. */
export const transcribeRecordingTools = [
  {
    name: "transcribe_recording",
    description:
      "תמלול הקלטה (שמע או וידאו, עד 50MB) בתוך המערכת, בעברית ועם שמות הצוות והלקוחות. נותנים message_id של הודעת וואטסאפ, או url ישיר לקובץ (https). ההקלטה לא נשמרת במסך ההקלטות, אלא אם מבקשים keep. מוחזר recording_id. התמלול רץ ברקע: קוראים שוב עם recording_id אחרי כחצי דקה כדי לקבל אותו. עולה כרבע דולר לשעת שמע, אז לא מתמללים שוב הקלטה שכבר קיבלה recording_id. לא שולח כלום. רק מכלי ה-MCP.",
    parameters: {
      type: "object",
      properties: {
        message_id: {
          type: "string",
          description: "מזהה הודעת הוואטסאפ עם ההקלטה, מ-get_chat_history",
        },
        url: {
          type: "string",
          description: "קישור ישיר לקובץ ההקלטה, אם אין message_id",
        },
        title: { type: "string", description: "שם להקלטה במערכת" },
        keep: {
          type: "boolean",
          description:
            "true רק כשהמשתמש ביקש במפורש לשמור את ההקלטה במסך ההקלטות. ברירת המחדל: רק תמלול, והקובץ נמחק אחריו",
        },
        recording_id: {
          type: "string",
          description: "הקלטה שכבר נמסרה לכלי הזה: מחזיר את מצב התמלול והטקסט",
        },
      },
    },
  },
];
