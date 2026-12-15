import type { AdminClient, ArticleRow, ItemResult } from "../types.ts";
import { writeArticle } from "./write-article.ts";

/** Writes each article in turn; one article's failure is recorded and the rest continue. */
export async function writeArticles(
  admin: AdminClient,
  apiKey: string,
  tenantId: string,
  skinBlock: string,
  articles: Array<ArticleRow>,
) {
  const { clientById, siteById } = await loadArticleOwners(admin, articles);

  const results: Array<ItemResult> = [];
  for (const article of articles) {
    try {
      const client = article.client_id
        ? clientById.get(article.client_id)
        : null;
      const site = article.site_id ? siteById.get(article.site_id) : null;
      await writeArticle({
        admin,
        apiKey,
        tenantId,
        skinBlock,
        article,
        client,
        site,
      });
      results.push({ id: article.id, ok: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        "generate-publishing-article item error",
        article.id,
        message,
      );
      results.push({ id: article.id, ok: false, error: message });
    }
  }
  return results;
}

/** The clients and publishing sites the articles name, keyed by id. */
async function loadArticleOwners(
  admin: AdminClient,
  articles: Array<ArticleRow>,
) {
  const clientIds = [
    ...new Set(articles.map((article) => article.client_id).filter(Boolean)),
  ];
  const siteIds = [
    ...new Set(articles.map((article) => article.site_id).filter(Boolean)),
  ];
  const [{ data: clients }, { data: sites }] = await Promise.all([
    clientIds.length
      ? // tenant-scope: ids come from articles already checked to share one tenant
        admin
          .from("clients")
          .select("id,name,website,business_description,industry")
          .in("id", clientIds)
      : Promise.resolve({ data: [] }),
    siteIds.length
      ? // tenant-scope: ids come from articles already checked to share one tenant
        admin
          .from("publishing_sites")
          .select("id,name,categories,base_url")
          .in("id", siteIds)
      : Promise.resolve({ data: [] }),
  ]);
  const clientById = new Map(
    (clients ?? []).map((client) => [client.id, client]),
  );
  const siteById = new Map((sites ?? []).map((site) => [site.id, site]));
  return { clientById, siteById };
}
