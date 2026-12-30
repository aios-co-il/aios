/** Lets Carmen and Lilo find a podcast episode or music on Spotify by name and use its link. */
export const spotifyTools = [
  {
    name: "find_spotify_episode",
    description:
      "חיפוש פרק פודקאסט בספוטיפיי, רק פודקאסטים. שיר, אמן, אלבום או פלייליסט: find_spotify_music. מחזיר עד 10 פרקים עם שם, תוכנית, תאריך, אורך וקישור (url) שאפשר לשלוח. עם show בלבד: הפרקים האחרונים של התוכנית, מהחדש לישן. עם show ו-query: פרקים של התוכנית שמתאימים לנושא. לא שולח כלום ולא מנגן.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "נושא, אורח או שם הפרק" },
        show: { type: "string", description: "שם הפודקאסט, אם ידוע" },
        limit: {
          type: "number",
          description: "כמה פרקים להחזיר, 1 עד 10 (ברירת מחדל 5)",
        },
      },
    },
  },
  {
    name: "find_spotify_music",
    description:
      "חיפוש מוזיקה בספוטיפיי לפי שם: שיר, אמן, אלבום או פלייליסט. מחזיר עד 10 תוצאות עם שם, מבצע וקישור (url) ל-spotify_player. כשמבקשים שיר של אמן בלי שם שיר, מחפשים את האמן (type=artist) ומנגנים אותו. לא מנגן ולא שולח כלום.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "שם השיר והאמן, או שם האמן" },
        type: {
          type: "string",
          enum: ["track", "artist", "album", "playlist"],
          description: "מה מחפשים (ברירת מחדל track, שיר)",
        },
        limit: {
          type: "number",
          description: "כמה תוצאות להחזיר, 1 עד 10 (ברירת מחדל 5)",
        },
      },
      required: ["query"],
    },
  },
];
