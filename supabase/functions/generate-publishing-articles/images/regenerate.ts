import type { AdminClient, ArticleRow, ItemResult } from "../types.ts";
import { generateArticleImage } from "./generate-image.ts";
import { requestImagePrompts } from "./image-prompts.ts";

/** `mode: "images"`: draws fresh hero and inline images for articles that already have copy. */
export async function regenerateImages(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  articles: Array<ArticleRow>,
) {
  const imageResults: Array<ItemResult> = [];
  for (const article of articles) {
    try {
      await regenerateArticleImages(admin, apiKey, tenantId, article);
      imageResults.push({ id: article.id, ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        "regenerate-publishing-images item error",
        article.id,
        message,
      );
      imageResults.push({ id: article.id, ok: false, error: message });
    }
  }
  return {
    mode: "images",
    generated: imageResults.filter((result) => result.ok).length,
    failed: imageResults.filter((result) => !result.ok).length,
    results: imageResults,
  };
}

/** Asks for new image prompts from the written article, draws both images and stores their addresses. */
async function regenerateArticleImages(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  article: ArticleRow,
) {
  if (
    !article.title ||
    !Array.isArray(article.content) ||
    !article.content.length
  ) {
    throw new Error("אין תוכן כתוב למאמר, לכן אין ממה להפיק תמונות");
  }
  const { heroPrompt, inlinePrompt, imageAlt } = await requestImagePrompts(
    apiKey,
    article,
  );
  const [heroImage, inlineImage] = await Promise.all([
    generateArticleImage(
      admin,
      apiKey,
      tenantId,
      article.id,
      "hero",
      heroPrompt,
    ),
    generateArticleImage(
      admin,
      apiKey,
      tenantId,
      article.id,
      "inline",
      inlinePrompt,
    ),
  ]);
  if (!heroImage && !inlineImage) {
    throw new Error("יצירת התמונות נכשלה");
  }
  const { error: imageUpdateError } = await admin
    .from("publishing_articles")
    .update({
      ...(heroImage ? { hero_image_url: heroImage.url } : {}),
      ...(inlineImage ? { inline_image_url: inlineImage.url } : {}),
      ...(imageAlt ? { image_alt: imageAlt } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", article.id)
    .eq("tenant_id", tenantId);
  if (imageUpdateError) {
    throw imageUpdateError;
  }
}
