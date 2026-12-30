/** The owner's own Spotify: a one-time sign-in, then play and pause on their devices. */
export const spotifyPlayerTools = [
  {
    name: "connect_spotify",
    description:
      "קישור אישי להתחברות לספוטיפיי של המשתמש שמדבר איתך (פעם אחת), כדי שאפשר יהיה לנגן אצלו. בתוקף 15 דקות. נותנים את הקישור רק למשתמש עצמו. לא שולח כלום.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "spotify_player",
    description:
      "ניגון בספוטיפיי של המשתמש שמדבר איתך, אחרי connect_spotify. action=play עם link (מ-find_spotify_episode) מנגן במכשיר הפעיל או ב-device שנבחר; action=pause עוצר; action=devices מחזיר את המכשירים. צריך Premium וספוטיפיי פתוח באחד המכשירים.",
    parameters: {
      type: "object",
      properties: {
        action: { type: "string", enum: ["play", "pause", "devices"] },
        link: {
          type: "string",
          description: "קישור או URI של פרק, שיר, תוכנית או פלייליסט",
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
