/** Lets Carmen and Lilo find a podcast episode on Spotify and send its link. */
export const spotifyTools = [
  {
    name: "find_spotify_episode",
    description:
      "חיפוש פרק פודקאסט בספוטיפיי. מחזיר עד 10 פרקים עם שם, תוכנית, תאריך, אורך וקישור (url) שאפשר לשלוח. עם show בלבד: הפרקים האחרונים של התוכנית, מהחדש לישן. עם show ו-query: פרקים של התוכנית שמתאימים לנושא. לא שולח כלום ולא מנגן.",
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
];
