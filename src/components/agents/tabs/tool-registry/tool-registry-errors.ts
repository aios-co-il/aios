import { ZodError } from "zod";

/** Map registry save/load errors to short Hebrew text for toasts. */
export function toolRegistryErrorMessage(error: unknown): string {
  if (error instanceof ZodError) {
    return "הגדרת הכלי אינה תקינה — בדקו סוג handler וסכמת קלט.";
  }
  if (error && typeof error === "object" && "code" in error) {
    const code = String((error as { code?: string }).code ?? "");
    const message = String((error as { message?: string }).message ?? "");
    if (code === "23505") {
      return "כלי בשם הזה כבר קיים בארגון.";
    }
    if (code === "42501" || message.toLowerCase().includes("permission")) {
      return "אין הרשאה לערוך את מאגר הכלים. פנו לבעלים או למנהל צוות.";
    }
    if (message) {
      return message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "שמירת הכלי נכשלה.";
}
