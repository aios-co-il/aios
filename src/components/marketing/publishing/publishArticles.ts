import { articleLiveUrl, createArticleSlug } from "./articleUrls";
import { publishingDb as db } from "./publishingQueries";
import type { PublishingArticle, PublishingSite } from "./types";

/** An article with everything publishing needs: copy, site and target link. */
export type ReadyArticle = PublishingArticle & {
  title: string;
  site_id: string;
  target_url: string;
};

/** Whether the article has copy, a site and a target link. */
export function isReadyToPublish(
  article: PublishingArticle,
): article is ReadyArticle {
  return Boolean(
    article.title &&
    article.content?.length &&
    article.site_id &&
    article.target_url,
  );
}

/** The article's slug and its address on its magazine. */
function publicAddress(
  article: ReadyArticle,
  siteById: Map<string, PublishingSite>,
) {
  const slug = article.slug || createArticleSlug(article.title, article.id);
  return { slug, liveUrl: articleLiveUrl(siteById.get(article.site_id), slug) };
}

/** Marks every article published at its live address; throws when a site has no address or a write fails. */
export async function markPublished(
  selected: Array<ReadyArticle>,
  siteById: Map<string, PublishingSite>,
  tenantId: string,
) {
  const publishedAt = new Date().toISOString();
  const results = await Promise.all(
    selected.map((article) => {
      const { slug, liveUrl } = publicAddress(article, siteById);
      if (!liveUrl) {
        throw new Error(`לאתר של המאמר "${article.title}" אין כתובת פעילה`);
      }
      return db
        .from("publishing_articles")
        .update({
          status: "published",
          slug,
          live_url: liveUrl,
          published_at: publishedAt,
          updated_at: publishedAt,
        })
        .eq("id", article.id)
        .eq("tenant_id", tenantId);
    }),
  );
  const failed = results.find((result) => result.error);
  if (failed?.error) {
    throw failed.error;
  }
}

/** Whether every article's page loads and links to its target URL. */
export async function allLive(
  selected: Array<ReadyArticle>,
  siteById: Map<string, PublishingSite>,
) {
  const checks = await Promise.all(
    selected.map(async (article) => {
      const liveUrl = publicAddress(article, siteById).liveUrl ?? "";
      const response = await fetch(liveUrl, { cache: "no-store" });
      const html = await response.text();
      const escapedTarget = article.target_url
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;");
      return (
        response.ok &&
        (html.includes(`href="${article.target_url}"`) ||
          html.includes(`href="${escapedTarget}"`))
      );
    }),
  );
  return checks.every(Boolean);
}

/** Puts the articles back in review and clears their live address. */
export async function revertToReview(
  selected: Array<ReadyArticle>,
  tenantId: string,
) {
  await db
    .from("publishing_articles")
    .update({
      status: "review",
      live_url: null,
      published_at: null,
      updated_at: new Date().toISOString(),
    })
    .in(
      "id",
      selected.map((article) => article.id),
    )
    .eq("tenant_id", tenantId);
}
