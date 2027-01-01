import {
  MEDIA_ACTIONS,
  REMOTE_PHONE_TOOLS,
  TIDY_KINDS,
} from "../executors/phone-request-actions.ts";

/** An action on the caller's own phone, asked for from outside the app. */
export const phoneRequestTools = [
  {
    name: "run_on_phone",
    description:
      'פעולה בטלפון של המשתמש שמדבר איתך, כשהוא מבקש אותה מוואטסאפ, מקלוד או מהמחשב: לפתוח אפליקציה ("תפתחי לי את הבנק"), לשלוט במוזיקה או בעוצמה, להדליק GPS, או לפתוח את מסך הסידור של כפילויות באנשי קשר, תמונות, סרטונים, קבצים או הקלטות שיחה. הפעולה לא מתבצעת מכאן: היא מחכה בטלפון, והמשתמש לוחץ עליה. שולחים לו את link מהתשובה, ולא אומרים שזה בוצע. ניווט ליעד: get_navigation_link. שיר, אמן או פרק בספוטיפיי: spotify_player. תזכורת שמצלצלת: ring_phone_reminder. בתוך האפליקציה, כשיש כלי כמו open_app, הוא פועל ישר ועדיף.',
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          enum: REMOTE_PHONE_TOOLS,
          description:
            "open_app פתיחת אפליקציה, media_control שליטה במדיה שמתנגנת, turn_on_gps המסך עם מתג המיקום, tidy_phone מסך הסידור",
        },
        app_name: {
          type: "string",
          description:
            "ל-open_app: השם כפי שהוא מופיע בטלפון. שם לועזי באותיות אנגליות",
        },
        media_action: {
          type: "string",
          enum: MEDIA_ACTIONS,
          description: "ל-media_control",
        },
        tidy: {
          type: "string",
          enum: TIDY_KINDS,
          description: "ל-tidy_phone: מה לסדר",
        },
      },
      required: ["action"],
    },
  },
];
