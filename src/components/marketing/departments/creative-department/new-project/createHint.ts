import type { NewProjectMode } from "./useNewCreativeProject";

/** Why the create button is disabled, or null when nothing is missing. */
export function createHint(
  form: {
    mode: NewProjectMode;
    title: string;
    assignedClientId: string | null;
    selectedCopyId: string | null;
  },
  hidden: boolean,
): string | null {
  if (hidden) {
    return null;
  }
  if (form.mode === "from_copy" && !form.assignedClientId) {
    return "בחר לקוח (לא תוכן כללי) כדי לשייך פרויקט קופי";
  }
  if (form.mode === "from_copy" && !form.selectedCopyId) {
    return "בחר פרויקט קופי מהרשימה";
  }
  return !form.title.trim() ? "הזן שם לפרויקט" : null;
}
