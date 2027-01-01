/** A drive that starts from a link, so it can be asked for anywhere and opened on any phone. */
export const navigationTools = [
  {
    name: "get_navigation_link",
    description:
      'קישור שפותח ניווט ליעד ב-Waze או בגוגל מפות, בלחיצה אחת בטלפון. להשתמש כשהמשתמש מבקש לנווט, לנסוע או להגיע למקום ("תפתחי לי ווייז לרמת גן", "איך מגיעים לפגישה"). הכלי לא מתחיל נסיעה בעצמו: שולחים למשתמש את הקישור בתשובה, כל קישור בשורה משלו, ואומרים לו ללחוץ. אם היעד הוא לקוח, איש צוות או פגישה, קודם מוצאים את הכתובת בכלים האחרים, ואם אין כתובת שואלים. לא להמציא כתובת. בתוך האפליקציה, כשיש כלי navigate, הוא פותח את הניווט ישר ועדיף.',
    parameters: {
      type: "object",
      properties: {
        destination: {
          type: "string",
          description:
            "הכתובת או שם המקום, עם העיר אם ידועה. home כשהמשתמש אמר הביתה ו-work כשאמר לעבודה, בלי כתובת",
        },
        app: {
          type: "string",
          enum: ["waze", "google_maps"],
          description: "רק כשהמשתמש ביקש אפליקציה מסוימת",
        },
        mode: {
          type: "string",
          enum: ["driving", "walking", "transit"],
          description: "walking להליכה, transit לתחבורה ציבורית, אחרת driving",
        },
      },
      required: ["destination"],
    },
  },
];
