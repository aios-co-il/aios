import type { planSceneUpdate } from "../scene-update.ts";

type Plan = Exclude<ReturnType<typeof planSceneUpdate>, { error: unknown }>;

/** What Carmen tells the user after a scene changed: which redo, if any, the change queued. */
export function sceneUpdateMessage(plan: Plan, number: number) {
  return [
    `סצנה ${number} עודכנה בלוח (${plan.changed.join(", ") || "redo_clip"}), בלי עלות.`,
    plan.clipRedo
      ? "רק הסרטון של הסצנה הזו ייעשה מחדש בהפקה הבאה (workshop_produce_video, לפי הצעת המחיר והתקציב). שאר הסצנות נשארות כמו שהן."
      : plan.lineRedo
        ? "הסרטון של הסצנה נשאר: בהפקה הבאה (workshop_produce_video) המשפט החדש יוקלט בקול של הפרויקט ויסונכרן לשפתיים מחדש, לפי הצעת המחיר והתקציב."
        : "שום סצנה לא מונפשת מחדש: workshop_produce_video מרכיב את הסרט מחדש עם השינוי.",
    plan.stillRedo
      ? "התמונה של הסצנה לא תואמת עוד לתיאור החדש: workshop_make_stills יוצר מחדש רק אותה (עולה כסף, דרך התקציב)."
      : "",
    "אמרי למשתמש במשפט אחד מה השתנה, ושאלי אם להרכיב את הסרט מחדש.",
  ]
    .filter(Boolean)
    .join(" ");
}
