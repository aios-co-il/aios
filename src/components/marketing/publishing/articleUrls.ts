import type { PublishingSite } from "./types";

/** A readable, unique slug: the title in Hebrew-safe words plus the article id's first eight characters. */
export function createArticleSlug(title: string, articleId: string) {
  const normalized = title
    .trim()
    .toLowerCase()
    .replace(/['"׳״]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return `${normalized || "article"}-${articleId.slice(0, 8)}`;
}

/** The article's address on its magazine, or null while the site has no base URL. */
export function articleLiveUrl(site: PublishingSite | undefined, slug: string) {
  const baseUrl = site?.base_url?.replace(/\/+$/, "");
  return baseUrl ? `${baseUrl}/articles/${encodeURIComponent(slug)}` : null;
}
