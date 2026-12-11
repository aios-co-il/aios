import { isVideo, text } from "./values.ts";

/** What is missing before the first generation, in the user's words. */
export function missingForStudio(
  payload: Record<string, unknown>,
  counts: { scenes: number; copy: number },
) {
  const missing: Array<string> = [];
  if (!payload.logo_url) {
    missing.push("לוגו");
  }
  const refs = Array.isArray(payload.style_references)
    ? payload.style_references
    : [];
  if (refs.length === 0) {
    missing.push("רפרנס סגנון (תמונה או מודעה קודמת)");
  }
  if (isVideo(payload)) {
    if (counts.scenes === 0) {
      missing.push("סצנות לסטוריבורד");
    }
  } else if (counts.copy === 0 && !text(payload.brief_text)) {
    missing.push("קופי או בריף");
  }
  return missing;
}
