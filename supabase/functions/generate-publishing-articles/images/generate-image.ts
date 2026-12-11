import {
  ENTITY_ATTACHMENTS_BUCKET,
  type MagazineImageKind,
  publishingImageProxyUrl,
  publishingImageStoragePath,
} from "../../_shared/publishing-images.ts";
import { publicApiUrl } from "../../_shared/public-api/url.ts";
import type { AdminClient, ArticleImage } from "../types.ts";

/** Draws one article image, stores it privately and returns its proxy address; null when there is no prompt or a step fails. */
export async function generateArticleImage(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  articleId: string,
  kind: MagazineImageKind,
  prompt: string,
): Promise<ArticleImage | null> {
  if (!prompt) {
    return null;
  }
  const response = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-image-2.5-sunburst",
      prompt: `${prompt}. Editorial magazine photography, natural and credible, landscape composition, no text, no logos, no watermarks.`,
      n: 1,
      size: "1536x1024",
      quality: kind === "hero" ? "medium" : "low",
      output_format: "webp",
      output_compression: 82,
    }),
  });
  if (!response.ok) {
    console.error(
      "article image generation failed",
      kind,
      response.status,
      await response.text(),
    );
    return null;
  }
  const payload = await response.json();
  const encoded = payload?.data?.[0]?.b64_json;
  if (!encoded) {
    return null;
  }
  const bytes = Uint8Array.from(atob(encoded), (character) =>
    character.charCodeAt(0),
  );
  const path = publishingImageStoragePath(tenantId, articleId, kind);
  const { error } = await admin.storage
    .from(ENTITY_ATTACHMENTS_BUCKET)
    .upload(path, bytes, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: true,
    });
  if (error) {
    console.error("article image upload failed", kind, error.message);
    return null;
  }
  return {
    url: publishingImageProxyUrl(publicApiUrl(), articleId, kind),
    prompt,
  };
}
