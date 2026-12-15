// Turns Meta's refusal of a new template into Hebrew guidance when the WABA
// or number is not yet allowed to create templates.
import type { MetaError } from "../graph-request.ts";
import type { LineSettings } from "../request/templates-call.ts";

export type ExplainedError = { error: string; code: string; guidance?: string };

/** The error to show, with a code and, when known, what to do. */
export function explainTemplateMetaError(
  metaError: MetaError | undefined,
  fallback: string,
  settings?: LineSettings,
): ExplainedError {
  const subcode = Number(metaError?.error_subcode ?? 0);
  const userMsg = String(metaError?.error_user_msg ?? "").trim();
  if (
    subcode !== 2494160 &&
    !/not allowed to create or update templates/i.test(userMsg)
  ) {
    return { error: userMsg || fallback, code: "meta_template_error" };
  }
  const platform = String(settings?.platform_type ?? "").toUpperCase();
  if (platform === "ON_PREMISE") {
    return {
      error:
        "המספר עדיין במצב On-Premise — Meta לא מאפשרת יצירת תבניות עד השלמת רישום Cloud API.",
      code: "waba_template_creation_blocked",
      guidance:
        "ב-AIOS: חיבור ידני → בחרו את המספר → הזינו PIN בן 6 ספרות (אימות דו-שלבי של WhatsApp Business). אחרי הצלחה platform_type יהפוך ל-CLOUD_API. אם Billing כבר הוגדר — זה הצעד הבא.",
    };
  }
  return {
    error: "חשבון WhatsApp Business זה עדיין לא מאושר ליצירת תבניות ב-Meta.",
    code: "waba_template_creation_blocked",
    guidance:
      "WhatsApp Manager → Phone numbers → ודאו Cloud API (לא On-Premise) · אימות מספר · Billing על ה-WABA הנכון.",
  };
}
