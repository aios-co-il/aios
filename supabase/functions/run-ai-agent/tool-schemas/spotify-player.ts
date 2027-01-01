/** The owner's own Spotify: a one-time sign-in, then play and pause on their devices. */
export const spotifyPlayerTools = [
  {
    name: "connect_spotify",
    description:
      "קישור אישי להתחברות לספוטיפיי של המשתמש שמדבר איתך (פעם אחת), כדי שאפשר יהיה לנגן אצלו. רק אחרי ש-spotify_player אמר שהוא לא מחובר, או כשהמשתמש ביקש להתחבר. בתוקף 15 דקות. נותנים את הקישור רק למשתמש עצמו. לא שולח כלום.",
    parameters: {
      type: "object",
      properties: {
        reconnect: {
          type: "boolean",
          description:
            "true רק כשהמשתמש ביקש להתחבר מחדש, או כשהחיבור הקיים נדחה",
        },
      },
    },
  },
  {
    name: "spotify_player",
    description:
      "ניגון בספוטיפיי של המשתמש שמדבר איתך. מפעילים ישר, בלי connect_spotify קודם: אם הוא לא מחובר, הכלי אומר זאת. action=play עם link (שיר או אמן מ-find_spotify_music, פרק מ-find_spotify_episode) מנגן במכשיר הפעיל או ב-device שנבחר; action=pause עוצר; action=devices מחזיר את המכשירים. כשהמשתמש ביקש שיר ואז אומר שפתח את ספוטיפיי או שהמכשיר פעיל, מפעילים מיד play עם השיר שביקש, ולא רק בודקים מכשירים. אומרים שמשהו מתנגן רק אחרי שהכלי החזיר playing בתור הזה, ובשם המדויק של מה שנוגן. לא מנגנים פודקאסט כשביקשו שיר. מכשיר מופיע ברשימה רק כשספוטיפיי פתוח בו. צריך Premium וספוטיפיי פתוח באחד המכשירים.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["play", "pause", "devices"] },
        link: {
          type: "string",
          description:
            "קישור או URI של שיר, אמן, אלבום, פלייליסט, פרק או תוכנית",
        },
        device: {
          type: "string",
          description: "שם המכשיר, אם יש כמה (למשל iPhone, MacBook)",
        },
      },
      required: ["action"],
    },
  },
];
