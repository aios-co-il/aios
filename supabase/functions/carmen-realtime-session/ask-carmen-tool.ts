/** The Realtime function the voice model calls to reach Carmen's brain (`run-ai-agent`). */
export const ASK_CARMEN_TOOL = {
  type: "function",
  name: "ask_carmen",
  description:
    "המוח המלא של כרמן במערכת AIOS: שליפת נתונים (לקוחות, לידים, משימות, קמפיינים, דוחות, זיכרון) וביצוע פעולות. יש להעביר את בקשת המשתמש במלואה, בעברית.",
  parameters: {
    type: "object",
    properties: {
      question: {
        type: "string",
        description: "הבקשה המלאה של המשתמש",
      },
    },
    required: ["question"],
  },
} as const;
