import { generateArticleImage } from "../images/generate-image.ts";
import type { AdminClient, ArticleImage, GeneratedArticle } from "../types.ts";
import type { InspectedArticle } from "./inspect.ts";

/** Saves the copy for review, then draws and attaches the images; an image failure only logs. */
export async function storeArticle(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  articleId: string,
  inspected: InspectedArticle,
  generated: GeneratedArticle,
) {
  const { title, excerpt, content, faq, infographic } = inspected;
  const heroPrompt = String(
    inspected.hardened.hero_image_prompt ?? generated.hero_image_prompt ?? "",
  ).trim();
  const inlinePrompt = String(
    inspected.hardened.inline_image_prompt ??
      generated.inline_image_prompt ??
      "",
  ).trim();
  const imageAlt = String(
    inspected.hardened.image_alt ?? generated.image_alt ?? title,
  ).trim();

  // Persist copy first so an image timeout cannot discard a finished article.
  const { error: contentUpdateError } = await admin
    .from("publishing_articles")
    .update({
      title,
      excerpt,
      content,
      faq,
      infographic,
      image_alt: imageAlt,
      status: "review",
      updated_at: new Date().toISOString(),
    })
    .eq("id", articleId)
    .eq("tenant_id", tenantId);
  if (contentUpdateError) {
    throw contentUpdateError;
  }

  try {
    await attachImages(
      admin,
      apiKey,
      tenantId,
      articleId,
      heroPrompt,
      inlinePrompt,
    );
  } catch (imageError) {
    console.error(
      "generate-publishing-article images deferred",
      articleId,
      imageError,
    );
  }
}

/** Draws the hero and inline images and stores whichever succeeded. */
async function attachImages(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  articleId: string,
  heroPrompt: string,
  inlinePrompt: string,
) {
  const [heroImage, inlineImage]: Array<ArticleImage | null> =
    await Promise.all([
      generateArticleImage(
        admin,
        apiKey,
        tenantId,
        articleId,
        "hero",
        heroPrompt,
      ),
      generateArticleImage(
        admin,
        apiKey,
        tenantId,
        articleId,
        "inline",
        inlinePrompt,
      ),
    ]);
  if (heroImage || inlineImage) {
    await admin
      .from("publishing_articles")
      .update({
        ...(heroImage ? { hero_image_url: heroImage.url } : {}),
        ...(inlineImage ? { inline_image_url: inlineImage.url } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", articleId)
      .eq("tenant_id", tenantId);
  }
}
