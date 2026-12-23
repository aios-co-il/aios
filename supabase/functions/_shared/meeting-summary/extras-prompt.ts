// What the extras request asks the summary model for: the instructions and the
// JSON schema of its answer.
export const SUMMARY_EXTRAS_SYSTEM_PROMPT = `אתה מקבל סיכום מלא של פגישה עסקית בעברית. החזר JSON בלבד, לפי הסכמה, עם שני שדות:

short: סיכום קצר לשליחה בוואטסאפ, עד 900 תווים.
- בלי כותרת ובלי תאריך: הם נוספים בנפרד.
- פתח ב-3 עד 5 נקודות עיקריות, כל אחת בשורה שמתחילה ב-"• ".
- אחר כך "*החלטות:*" ונקודות, ואחריהן "*משימות:*" ונקודות בצורה "• משימה (אחראי, מועד)". אחראי או מועד שלא נאמרו לא נכתבים.
- סעיף בלי תוכן לא מופיע.
- עיצוב וואטסאפ בלבד: *מודגש* לכותרות הסעיפים. בלי #, בלי טבלאות ובלי קישורים.
- מספרים בספרות.

tasks: כל משימה או התחייבות לפעולה שמופיעה בסיכום, גם של הצד השני בפגישה.
- title: ניסוח קצר בציווי, עד 120 תווים.
- owner: שם האחראי כפי שמופיע בסיכום, גם כשהוא מהצד השני או לא מוכר. null רק כשהסיכום לא מציין אחראי.
- due_date: תאריך בפורמט YYYY-MM-DD רק כשהמועד נאמר במפורש או נגזר בוודאות מתאריך הפגישה (למשל "יום רביעי הקרוב"). אחרת null.
- due_text: המועד כפי שנאמר, או null.
- אל תמציא משימה, אחראי או מועד שאינם בסיכום.`;

export const EXTRAS_SCHEMA = {
  name: "meeting_summary_extras",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["short", "tasks"],
    properties: {
      short: { type: "string" },
      tasks: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["title", "owner", "due_date", "due_text"],
          properties: {
            title: { type: "string" },
            owner: { type: ["string", "null"] },
            due_date: { type: ["string", "null"] },
            due_text: { type: ["string", "null"] },
          },
        },
      },
    },
  },
};
