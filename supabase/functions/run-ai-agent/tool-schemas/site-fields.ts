/** Shared fields of the site tools' schemas (site.ts). */
import type { SiteToolName } from "../../_shared/carmen/site-tools.ts";

export const DRAFT =
  "שומר טיוטה בלבד, שום דבר לא עולה לאתר. אחרי השמירה הראי קישור עם site_preview_link.";
export const page = {
  type: "string",
  description: "ה-slug של העמוד: home, testimonials, white-label, academy",
};
export const sectionId = {
  type: "string",
  description: "מזהה הסקשן בעמוד (sections[].id מ-site_get_document)",
};
export const version = {
  type: "integer",
  description:
    "הגרסה שקראת ב-site_get_document (0 למסמך שעוד לא נשמר). אם השתנה מאז, הכלי מסרב וצריך לקרוא שוב",
};
export const kind = {
  type: "string",
  enum: ["page", "post", "theme", "chrome"],
  description: "page עמוד, post פוסט באקדמיה, theme עיצוב, chrome תפריט ותחתית",
};
export const slug = {
  type: "string",
  description: "slug של עמוד או פוסט (לא נדרש ל-theme ול-chrome)",
};

export function tool(
  name: SiteToolName,
  description: string,
  properties: Record<string, unknown>,
  required: Array<string>,
) {
  return {
    name,
    description,
    parameters: { type: "object", properties, required },
  };
}
