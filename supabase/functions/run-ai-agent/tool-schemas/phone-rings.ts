import { PHONE_RING_SOUND_KEYS } from "../executors/phone-ring-sounds.ts";

const SOUND = {
  type: "string",
  enum: PHONE_RING_SOUND_KEYS,
  description:
    "הצליל שהמשתמש ביקש: irish_whistle חליל אירי (גם כשאמר חלילים), low_whistle חליל אירי נמוך, irish_dance ריקוד אירי, harp נבל, marimba מרימבה, phone צלצול הטלפון. בלי בקשה לצליל, להשמיט.",
};

/** Reminders that ring on the caller's own phone, in the AIOS app (Lilo, Zumi). */
export const phoneRingTools = [
  {
    name: "ring_phone_reminder",
    description:
      'תזכורת שמצלצלת בטלפון של המשתמש שמדבר איתך, באפליקציה, גם כשהיא סגורה. להשתמש כשהוא מבקש צלצול, התראה בטלפון או צליל בשם ("את המשימה הזאת אני רוצה לשמוע בריקוד אירי"). תזכורת רגילה בלי צלצול, תזכורת שחוזרת כל יום או שבוע, או תזכורת בוואטסאפ: create_agent_task. שעה מסוימת: ring_at. לפי משימה: task, והצלצול זז עם המשימה ונעצר כשהיא נסגרת. קריאה חוזרת לאותו צלצול מחליפה את הצליל. לומר את השעה והצליל רק לפי התשובה, ולמסור למשתמש את notes.',
    parameters: {
      type: "object",
      properties: {
        text: {
          type: "string",
          description:
            "מה יופיע בטלפון, מילה במילה. בצלצול של משימה אפשר להשמיט, וזה יהיה שם המשימה",
        },
        ring_at: {
          type: "string",
          description:
            "הרגע שבו הטלפון מצלצל, ISO UTC (2026-06-20T18:30:00Z עבור 21:30 בישראל). בצלצול של משימה, רק כשהמשתמש נקב בשעה אחרת או שלמשימה אין שעה",
        },
        task: {
          type: "string",
          description: "id של משימה, או מילים מהכותרת שלה",
        },
        minutes_before: {
          type: "number",
          description: "כמה דקות לפני השעה של המשימה. רק עם task ובלי ring_at",
        },
        sound: SOUND,
      },
    },
  },
  {
    name: "ring_before_meetings",
    description:
      'כלל קבוע בטלפון של המשתמש שמדבר איתך: צלצול לפני כל פגישה ביומן שמסונכרן לטלפון שלו ("5 דקות לפני כל זום, חלילים"). הטלפון קורא את היומן בעצמו, ולכן לא צריך יומן מחובר ב-AIOS, ופגישה שזזה או בוטלה מתעדכנת לבד. לא קובעים תזכורת נפרדת לכל פגישה. לפגישה אחת מסוימת: ring_phone_reminder. למסור למשתמש את notes.',
    parameters: {
      type: "object",
      properties: {
        minutes_before: {
          type: "number",
          description: "כמה דקות לפני תחילת הפגישה",
        },
        meetings: {
          type: "string",
          enum: ["all", "video", "zoom"],
          description:
            "all כל פגישה עם שעה, video פגישות עם קישור לשיחת וידאו, zoom רק עם קישור לזום",
        },
        title_contains: {
          type: "string",
          description: "רק פגישות שהכותרת שלהן מכילה את המילים האלה",
        },
        sound: SOUND,
      },
      required: ["minutes_before", "meetings"],
    },
  },
  {
    name: "list_phone_rings",
    description:
      "הצלצולים והכללים לפני פגישות שנקבעו בטלפון של המשתמש שמדבר איתך, והאם הטלפון מחובר ויצלצל.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "cancel_phone_ring",
    description:
      "ביטול צלצול, או כלל לפני פגישות, בטלפון של המשתמש שמדבר איתך. קודם list_phone_rings בשביל ה-id.",
    parameters: {
      type: "object",
      properties: {
        id: { type: "string", description: "id מ-list_phone_rings" },
      },
      required: ["id"],
    },
  },
];
