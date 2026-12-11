import { changedMotionRefusal } from "./motion-direction.ts";
import { clean, given, LIMITS } from "./scene-text.ts";
import type { SceneRow } from "./scene-update.ts";

/**
 * Why the request cannot apply to this scene, in Carmen's words, or null: the user's own video
 * has no picture or motion to change and cannot be animated, a generated picture's description
 * cannot be emptied, the user's own picture has no description, and motion must stay possible.
 */
export function sceneUpdateRefusal(
  scene: SceneRow,
  args: Record<string, unknown>,
  { footage, ownPicture }: { footage: boolean; ownPicture: boolean },
): { error: string } | null {
  if (
    footage &&
    (given(args, "visual_prompt") || given(args, "motion_prompt"))
  ) {
    return {
      error:
        "הסצנה הזו היא סרטון של המשתמש: אין לה תיאור תמונה או תנועה לשנות. אפשר לשנות בה כיתוב, קריינות, שם ואורך.",
    };
  }
  if (footage && (args.lipsync === true || args.redo_clip === true)) {
    return {
      error:
        "הסצנה הזו היא סרטון של המשתמש: אי אפשר להנפיש אותו מחדש או להוסיף לו ליפ סינק. אפשר לשנות בה כיתוב, קריינות, שם ואורך.",
    };
  }
  if (given(args, "visual_prompt")) {
    if (!clean(args.visual_prompt, LIMITS.visual_prompt)) {
      return { error: "visual_prompt לא יכול להיות ריק." };
    }
    if (ownPicture) {
      return {
        error:
          "התמונה בסצנה הזו היא התמונה של המשתמש ולא נוצרה מתיאור, ולכן אין מה לשנות ב-visual_prompt. תמונה אחרת: המשתמש מעלה אותה בלשונית הנכסים, ואז עורכים מחדש עם workshop_edit_from_assets.",
      };
    }
  }

  const posing = changedMotionRefusal(scene, args);
  if (posing) {
    return posing;
  }
  return null;
}
