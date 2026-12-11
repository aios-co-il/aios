import { useMemo, useState } from "react";
import { normalizeClientName } from "./importCells";
import type { usePublishingQueries } from "./publishingQueries";
import {
  articleClientOptionsOf,
  clientPublishableArticlesOf,
  correlateSites,
  filterArticles,
  pbnRowsFor,
  unrelatedProjectsOf,
} from "./publishingSelectors";
import type { ArticleStatusFilter } from "./types";

/** The article filters and every lookup and list the studio derives from its queries. */
export function usePublishingView({
  sites,
  vercelProjects,
  clients,
  articles,
}: ReturnType<typeof usePublishingQueries>) {
  const [articleStatusFilter, setArticleStatusFilter] =
    useState<ArticleStatusFilter>("all");
  const [articleClientFilter, setArticleClientFilter] = useState("all");

  const siteByKey = useMemo(
    () => new Map(sites.map((site) => [site.site_key, site])),
    [sites],
  );
  const siteById = useMemo(
    () => new Map(sites.map((site) => [site.id, site])),
    [sites],
  );
  const clientByName = useMemo(
    () =>
      new Map(
        clients.map((client) => [normalizeClientName(client.name), client]),
      ),
    [clients],
  );
  const correlatedSites = useMemo(
    () => correlateSites(vercelProjects, sites),
    [sites, vercelProjects],
  );
  const visiblePbnSites = useMemo(
    () =>
      sites.filter(
        (site) => site.destination_type === "pbn" && !site.is_hidden,
      ),
    [sites],
  );
  const publishedArticles = useMemo(
    () => articles.filter((article) => article.status === "published"),
    [articles],
  );
  const articleClientOptions = useMemo(
    () => articleClientOptionsOf(articles),
    [articles],
  );
  const filteredArticles = useMemo(
    () => filterArticles(articles, articleStatusFilter, articleClientFilter),
    [articleClientFilter, articleStatusFilter, articles],
  );
  const clientPublishableArticles = useMemo(
    () => clientPublishableArticlesOf(articles, articleClientFilter),
    [articleClientFilter, articles],
  );
  const pbnRows = useMemo(
    () => pbnRowsFor(visiblePbnSites, vercelProjects),
    [vercelProjects, visiblePbnSites],
  );
  const unrelatedProjects = useMemo(
    () => unrelatedProjectsOf(correlatedSites, sites),
    [correlatedSites, sites],
  );
  return {
    articleStatusFilter,
    setArticleStatusFilter,
    articleClientFilter,
    setArticleClientFilter,
    siteByKey,
    siteById,
    clientByName,
    correlatedSites,
    visiblePbnSites,
    publishedArticles,
    articleClientOptions,
    filteredArticles,
    clientPublishableArticles,
    pbnRows,
    unrelatedProjects,
  };
}
