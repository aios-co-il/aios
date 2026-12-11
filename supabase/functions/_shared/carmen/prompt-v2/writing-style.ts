/** Tone and length from the agent's settings; the voice session shares it. */
export function buildWritingStyle(
  style?: string | null,
  length?: string | null,
): string {
  let section = "";

  if (style && style !== "professional") {
    const styleMap: Record<string, string> = {
      friendly: "כתוב בסגנון חברותי וחמול.",
      formal: "כתוב בסגנון פורמלי ועסקי.",
      casual: "כתוב בסגנון קזואלי ונגיש.",
      empathetic: "כתוב בסגנון אמפתי ומבין.",
    };
    if (styleMap[style]) {
      section += `\n${styleMap[style]}`;
    }
  }

  if (length) {
    const lengthMap: Record<string, string> = {
      short: "הגבל תשובות ל-2-3 משפטים מקסימום.",
      detailed: "תן תשובות מפורטות ומקיפות.",
    };
    if (lengthMap[length]) {
      section += `\n${lengthMap[length]}`;
    }
  }

  return section;
}
