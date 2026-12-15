/** Carmen's hand-off to the user's own Claude projects (aios#1624); offered only to their owner. */
export const projectTools = [
  {
    name: "contact_project",
    description:
      'העברת הודעה לאחד מפרויקטי ה-Claude של המשתמש (למשל PA, CTO, שיווק). השתמשי כשהמשתמש מבקש לבדוק, לשאול או לבקש משהו מפרויקט ("תבדקי עם ה-PA", "תפתחי טיקט ל-CTO"), או כשהבקשה דורשת מייל, יומן, דרייב, תיאום בין פרויקטים או עבודה ארוכה (ל-PA). התשובה של הפרויקט תגיע לאותה שיחה מעצמה; אמרי למשתמש בקצרה שהעברת.',
    parameters: {
      type: "object",
      properties: {
        project: {
          type: "string",
          description: "שם הפרויקט מהרשימה בהנחיות (למשל PA, CTO)",
        },
        message: {
          type: "string",
          description:
            "ההודעה לפרויקט, מנוסחת בבירור ובשלמות, כולל ההקשר שהפרויקט צריך",
        },
      },
      required: ["project", "message"],
    },
  },
];
