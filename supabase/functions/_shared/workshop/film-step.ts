/** What a workshop turn tells Carmen about the next step of the open project. */

/**
 * On Staging Carmen answered "תעשי מה שצריך" with the step she was missing (a storyboard, a scene)
 * as a task for the user. Every workshop turn on a project tells her to do that step herself.
 */
export const DO_THE_STEP =
  "חסר שלב בדרך (סטוריבורד, סצנה, תמונת מקור שכבר בפרויקט)? עשי אותו בעצמך עם הכלים שלך והמשיכי, ואל תבקשי מהמשתמש לעשות אותו. שאלי את המשתמש רק על מה שאי אפשר להסיק, ורק שאלה אחת.";

/** One project moves between copy, pictures and film; a picture already in it can become a film. */
export const ANY_KIND =
  "הפרויקט לא נעול לסוג אחד: הוא יכול לעבור בין קופי, תמונות וסרטון. סרטון מתמונה שכבר בפרויקט: workshop_storyboard עם from_artifact_id של התמונה.";

export interface FilmState {
  scenes: number;
  withStill: number;
  narrated: boolean;
  /** A scene's character says a line to the camera: it is recorded in the chosen voice too. */
  talking?: boolean;
  voiceChosen: boolean;
  producing: boolean;
}

/** The next film step for the project as it stands. */
export function nextFilmStep(state: FilmState): string {
  if (state.scenes === 0) {
    return "כתיבת סטוריבורד (workshop_storyboard)";
  }
  if (state.withStill < state.scenes) {
    return "יצירת התמונות לסצנות (workshop_make_stills)";
  }
  if ((state.narrated || state.talking === true) && !state.voiceChosen) {
    return "בחירת קול (workshop_choose_voice)";
  }
  if (state.producing) {
    return "ההפקה רצה; לעדכון workshop_get_state";
  }
  return "הפקת הסרט (workshop_produce_video)";
}
