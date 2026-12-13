/**
 * workshop_edit_from_assets (edit-tool.ts builds the scenes): the video editor's tool schema.
 * Free: nothing is generated here.
 */

import { summaryMotionField } from "./motion-direction.ts";
import { briefAnswersField } from "./project-brief.ts";
import { spokenField } from "./spoken-text.ts";

export const EDIT_TOOL = {
  name: "workshop_edit_from_assets",
  description:
    "רק לחומרים שהמשתמש העלה ללשונית הנכסים. סרטון מתמונה שכרמן יצרה בפרויקט (או מתמונה שהמשתמש סימן בלוח) עושים עם workshop_storyboard ו-from_artifact_id, לא כאן. עורכת סרט מהחומרים של המשתמש: כל סרטון או תמונה שהועלו ללשונית הנכסים של הפרויקט הופכים לסצנה, לפי הסדר. סרטון נכנס כמו שהוא, ותמונה מקבלת תנועה בסרט (motion) או הנפשה במנוע בתשלום בהפקה. אפשר לתת לכל סצנה כותרת, כיתוב, קריינות, תנועה ואורך. סצנה מדברת: כשהמשתמש מבקש שהדמות בתמונה תדבר למצלמה (למשל כל סקין מציגה את עצמה), מעבירים לסצנה lipsync=true ו-dialogue עם המשפט שלה, ו-speaker. הדמות בתמונה של המשתמש עצמה אומרת את המשפט בליפ סינק, בקול שנבחר לפרויקט (workshop_choose_voice), ולא בקול של המנוע. כשכל תמונה היא לוק אחר של אותה דמות (הסקינים של כרמן), skin_switch=true בכל סצנה שעוברת ללוק אחר. התמונות הן תמיד התמונות האמיתיות שהמשתמש העלה, אף פעם לא תמונה שהומצאה. כל המערכים לפי סדר הסצנות. הפורמט נשאר של הפרויקט (סרט לרילס הוא 9:16), ותמונה בגודל אחר ממלאת את המסך בחיתוך, בלי מתיחה. כשהתמונה היא עיצוב מוכן עם טקסט (מודעה, פוסטר, באנר), בהפקה מעבירים keep_design=true: היא נשארת שלמה וכמו שהיא, והסרט מזיז עליה מצלמה. לא עולה כסף. כשהמשתמש מבקש שהתמונות יונפשו באמת (דמויות שזזות), מעבירים keep_design=false. כשהמשתמש ביקש לאשר את התסריט לפני: הציגי לו את הסצנות והמשפטים ועצרי עד שהוא מאשר, ורק אז workshop_produce_video מרכיב את הסרט.",
  parameters: {
    type: "object",
    properties: {
      item_id: { type: "string" },
      asset_ids: {
        type: "array",
        items: { type: "string" },
        description:
          "הנכסים לפי סדר הסרט. בלי זה: כל הסרטונים והתמונות של הפרויקט לפי סדר ההעלאה.",
      },
      titles: {
        type: "array",
        items: { type: "string" },
        description:
          "שם קצר לכל סצנה בלוח (למשל הקמפיינרית), לפי הסדר. בלי זה: שם הקובץ.",
      },
      captions: {
        type: "array",
        items: { type: "string" },
        description: "כיתוב על המסך לכל סצנה, לפי הסדר.",
      },
      voiceover: {
        type: "array",
        items: { type: "string" },
        description: spokenField(
          "קריינות לכל סצנה, לפי הסדר. בסצנה מדברת בלי dialogue, הדמות אומרת את הקריינות.",
        ),
      },
      motion: {
        type: "array",
        items: { type: "string" },
        description: summaryMotionField(
          "איך כל תמונה זזה, באנגלית, לפי הסדר (למשל Slow push-in. The chef lifts the pan and holds it toward the lens. Ends with the pan still, steam rising.). לכל תמונה פעולה אחת שמתאימה למה שרואים בה.",
        ),
      },
      lipsync: {
        type: "array",
        items: { type: "boolean" },
        description:
          "true לסצנה שבה הדמות בתמונה מדברת למצלמה בליפ סינק, לפי הסדר. רק לתמונות, לא לסרטונים.",
      },
      dialogue: {
        type: "array",
        items: { type: "string" },
        description: spokenField(
          "המשפט שהדמות אומרת למצלמה בסצנה, בעברית, לפי הסדר. סצנה עם משפט מדברת גם בלי lipsync, אלא אם lipsync=false.",
        ),
      },
      speaker: {
        type: "array",
        items: { type: "string" },
        description:
          "מי מדברת בכל סצנה, באנגלית, לפי הסדר (למשל Carmen, a 3D animated woman with long curly brown hair in a black blazer).",
      },
      skin_switch: {
        type: "array",
        items: { type: "boolean" },
        description:
          "מעבר החלפת סקין (הבזק, פופ וסוויפ של אור) לפי סדר הסצנות: true בסצנה שהמעבר אליה מחליף את הלוק של אותה דמות (למשל מסקין אחד של כרמן לאחר), false לבטל. לסצנה הראשונה אין מעבר.",
      },
      durations: {
        type: "array",
        items: { type: "number" },
        description:
          "אורך כל סצנה בשניות, לפי הסדר. בלי זה: image_seconds לתמונה, ולסצנה מדברת מספיק זמן למשפט.",
      },
      image_seconds: {
        type: "number",
        description: "כמה שניות כל תמונה על המסך (ברירת מחדל 3).",
      },
      film_brief: { type: "string" },
      brief_answers: briefAnswersField,
      replace: {
        type: "boolean",
        description: "true מחליף סטוריבורד קיים.",
      },
    },
    required: ["item_id"],
  },
};
