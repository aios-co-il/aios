import { requestArticleJson } from "../llm/request-article-json.ts";

/** Ask for fresh image directions from an already written article. */
export async function requestImagePrompts(
  apiKey: string,
  article: {
    title: string | null;
    excerpt: string | null;
    content: unknown;
    category: string | null;
    primary_keyword: string;
  },
) {
  const body = Array.isArray(article.content)
    ? article.content.slice(0, 14).join("\n")
    : "";
  const generated = await requestArticleJson(
    apiKey,
    `את עורכת ויזואלית במגזין ישראלי. הפיקי הנחיות צילום למאמר קיים.
ההנחיות באנגלית, ספציפיות לתוכן, ללא טקסט, לוגו או סימני מים בתוך התמונה. החזירי JSON תקין בלבד.`,
    `הפיקי שתי הנחיות תמונה וכתובית נגישות עבור המאמר:
${JSON.stringify({ title: article.title, excerpt: article.excerpt, category: article.category, primary_keyword: article.primary_keyword, body })}

החזירי בדיוק:
{"hero_image_prompt":"","inline_image_prompt":"","image_alt":""}`,
    0.4,
  );
  return {
    heroPrompt: String(generated.hero_image_prompt ?? "").trim(),
    inlinePrompt: String(generated.inline_image_prompt ?? "").trim(),
    imageAlt: String(generated.image_alt ?? "").trim(),
  };
}
