/** The video director skin's Carmen tools, as the model sees them. */

export const VIDEO_DIRECTOR_TOOLS = [
  {
    name: "get_video_storyboard",
    description:
      "סטוריבורד של פרויקט וידאו: סצנות, סטטוס, קליפ נוכחי, קריינות, מוזיקה והרכב אחרון.",
    parameters: {
      type: "object",
      properties: {
        item_id: { type: "string", description: "מזהה פרויקט הקריאייטיב" },
      },
      required: ["item_id"],
    },
  },
  {
    name: "render_video_film",
    description:
      "שולח הרכבת סרט מהקליפ הנוכחי של כל סצנה (סצנה בלי קליפ לא נכנסת). ההרכבה מקומית ולא עולה כסף. לא מפעיל מנועי סצנות ולא יוצר אפקטי סאונד (משתמש רק באפקטים שכבר נוצרו בהפקה).",
    parameters: {
      type: "object",
      properties: {
        item_id: { type: "string" },
        aspect: {
          type: "string",
          enum: ["9:16", "16:9", "1:1", "4:5"],
        },
      },
      required: ["item_id"],
    },
  },
];

export function isVideoDirectorTool(name: string) {
  return VIDEO_DIRECTOR_TOOLS.some((tool) => tool.name === name);
}
