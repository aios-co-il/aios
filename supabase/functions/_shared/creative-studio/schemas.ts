import {
  ATTACH_ROLES,
  DRAWERS,
  FORMATS,
  SCENE_ENGINES,
  SOUND_ENGINES,
  STILL_MODELS,
  UI_ACTIONS,
} from "./options.ts";

const itemIdParam = {
  item_id: {
    type: "string",
    description: "מזהה פרויקט הקריאייטיב (מגיע בהקשר הסטודיו)",
  },
};

export const CREATIVE_STUDIO_TOOLS = [
  {
    name: "get_studio_state",
    description:
      "מצב הסטודיו של פרויקט קריאייטיב: סוג (סרטון/סטטי), פורמט, מותג (לוגו, רפרנסים, דמות), הגדרות מנועים, סצנות או וריאציות, מצב הפקה, ומה חסר כדי להתחיל.",
    parameters: {
      type: "object",
      properties: itemIdParam,
      required: ["item_id"],
    },
  },
  {
    name: "update_studio_settings",
    description:
      "משנה הגדרות של פרויקט קריאייטיב: פורמט, סגנון ויזואלי, מודל לפריימים, מנוע הנפשה, מנוע סאונד, קול קריינות. לא עולה כסף.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        format: { type: "string", enum: [...FORMATS] },
        visual_style: { type: "string", description: "מזהה סגנון ויזואלי" },
        still_model: { type: "string", enum: [...STILL_MODELS] },
        scene_engine: { type: "string", enum: [...SCENE_ENGINES] },
        sound_engine: { type: "string", enum: [...SOUND_ENGINES] },
        voice_id: { type: "string", description: "ElevenLabs voice id" },
      },
      required: ["item_id"],
    },
  },
  {
    name: "attach_to_project",
    description:
      "מצרף קובץ שהמשתמש העלה בצ׳אט לפרויקט: לוגו, רפרנס סגנון, ספר מותג, או תמונת הדמות הקבועה לסרטון. מקבל את הקישור מהודעת הצ׳אט.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        file_url: { type: "string" },
        file_name: { type: "string" },
        role: { type: "string", enum: [...ATTACH_ROLES] },
      },
      required: ["item_id", "file_url", "role"],
    },
  },
  {
    name: "edit_scene",
    description:
      "עורך סצנה בסטוריבורד לפי מספר הסצנה (1 = הראשונה): מה רואים, מה זז, טקסט על המסך, קריינות, משך, שם. לא עולה כסף; כדי לראות שינוי בתמונה צריך פריים חדש או הנפשה מחדש.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        scene_number: { type: "number" },
        title: { type: "string" },
        visual_prompt: { type: "string" },
        motion_prompt: { type: "string" },
        overlay_text: { type: "string" },
        voiceover_text: { type: "string" },
        duration_s: { type: "number" },
      },
      required: ["item_id", "scene_number"],
    },
  },
  {
    name: "add_scene",
    description:
      "מוסיף סצנה לסטוריבורד, אחרי סצנה מסוימת או בסוף. לא עולה כסף.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        after_scene_number: {
          type: "number",
          description: "0 = בהתחלה; ריק = בסוף",
        },
        title: { type: "string" },
        visual_prompt: { type: "string" },
        motion_prompt: { type: "string" },
        overlay_text: { type: "string" },
        voiceover_text: { type: "string" },
        duration_s: { type: "number" },
      },
      required: ["item_id"],
    },
  },
  {
    name: "delete_scene",
    description:
      "מוחק סצנה מהסטוריבורד. מבקשים אישור מהמשתמש קודם ושולחים confirmed=true רק אחריו.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        scene_number: { type: "number" },
        confirmed: { type: "boolean" },
      },
      required: ["item_id", "scene_number"],
    },
  },
  {
    name: "studio_ui_action",
    description:
      "מפעיל בסטודיו הפתוח את אותו כפתור שהמשתמש היה לוחץ: produce_video (הפק/עדכן סרט), generate_variations (וריאציות לכל הקונספטים), single_variation, revise_variation (תיקון וריאציה לפי הערה), regenerate_frame (פריים חדש לסצנה), animate_scene, approve_to_campaigns, focus_scene, focus_variation, open_drawer. פעולות בתשלום פותחות על המסך חלון עלות לאישור — לא צריך לשאול לפני כן, רק להגיד שזה נפתח.",
    parameters: {
      type: "object",
      properties: {
        ...itemIdParam,
        action: { type: "string", enum: [...UI_ACTIONS] },
        scene_number: { type: "number" },
        variation_id: { type: "string" },
        note: {
          type: "string",
          description: "הנחיה לתיקון (revise_variation / regenerate_frame)",
        },
        text_as_layers: {
          type: "boolean",
          description: "וריאציות סטטיות: טקסט כשכבות עריכות במקום על התמונה",
        },
        mixed_structure: {
          type: "boolean",
          description: "generate_variations: מבנה שונה לכל קונספט",
        },
        drawer: { type: "string", enum: [...DRAWERS] },
      },
      required: ["item_id", "action"],
    },
  },
];

/** Whether the tool name is one of the Creative studio tools. */
export function isCreativeStudioTool(name: string) {
  return CREATIVE_STUDIO_TOOLS.some((tool) => tool.name === name);
}
