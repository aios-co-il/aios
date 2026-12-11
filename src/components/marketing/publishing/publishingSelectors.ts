import type {
  ArticleStatusFilter,
  PublishingArticle,
  PublishingSite,
  VercelProject,
} from "./types";

/** A Vercel project with the AIOS site it serves, matched by project id, `site-NN` name or domain. */
export type CorrelatedSite = {
  project: VercelProject;
  site: PublishingSite | undefined;
  primaryDomain: string | null;
};

/** A visible PBN site with its Vercel project and main domain. */
export type PbnRow = {
  site: PublishingSite;
  project: VercelProject | null;
  primaryDomain: string | null;
};

/** The verified domain, else the first domain, of the project. */
function primaryDomainOf(project: VercelProject | null | undefined) {
  return (
    project?.domains.find((domain) => domain.verified)?.name ??
    project?.domains[0]?.name ??
    null
  );
}

/** Each Vercel project matched to the AIOS site it serves. */
export function correlateSites(
  vercelProjects: Array<VercelProject>,
  sites: Array<PublishingSite>,
): Array<CorrelatedSite> {
  return vercelProjects.map((project) => {
    const numberedKey = project.name.match(/site-(\d+)$/i)?.[0]?.toLowerCase();
    const domainNames = project.domains.map((domain) =>
      domain.name.toLowerCase(),
    );
    const site = sites.find(
      (candidate) =>
        candidate.connection_id === project.id ||
        (!!numberedKey && candidate.site_key === numberedKey) ||
        (!!candidate.base_url &&
          domainNames.includes(
            candidate.base_url
              .replace(/^https?:\/\//, "")
              .replace(/\/$/, "")
              .toLowerCase(),
          )),
    );
    return { project, site, primaryDomain: primaryDomainOf(project) };
  });
}

/** Each visible PBN site with the Vercel project that serves it. */
export function pbnRowsFor(
  visiblePbnSites: Array<PublishingSite>,
  vercelProjects: Array<VercelProject>,
): Array<PbnRow> {
  return visiblePbnSites.map((site) => {
    const project = vercelProjects.find(
      (candidate) =>
        candidate.id === site.connection_id ||
        candidate.name.toLowerCase().endsWith(site.site_key.toLowerCase()),
    );
    return {
      site,
      project: project ?? null,
      primaryDomain: primaryDomainOf(project),
    };
  });
}

/** Vercel projects no AIOS site serves and nobody hid. */
export function unrelatedProjectsOf(
  correlatedSites: Array<CorrelatedSite>,
  sites: Array<PublishingSite>,
) {
  return correlatedSites.filter(
    ({ project, site }) =>
      !site &&
      !sites.some(
        (candidate) =>
          candidate.connection_id === project.id && candidate.is_hidden,
      ),
  );
}

/** The distinct customer names of the articles, in Hebrew order. */
export function articleClientOptionsOf(articles: Array<PublishingArticle>) {
  return [
    ...new Set(
      articles
        .map((article) => article.customer_name?.trim())
        .filter((name): name is string => Boolean(name)),
    ),
  ].sort((a, b) => a.localeCompare(b, "he"));
}

/** The articles that match the status and customer filters. */
export function filterArticles(
  articles: Array<PublishingArticle>,
  statusFilter: ArticleStatusFilter,
  clientFilter: string,
) {
  return articles.filter((article) => {
    if (statusFilter === "published" && article.status !== "published") {
      return false;
    }
    if (statusFilter === "unpublished" && article.status === "published") {
      return false;
    }
    if (
      clientFilter !== "all" &&
      article.customer_name?.trim() !== clientFilter
    ) {
      return false;
    }
    return true;
  });
}

/** The chosen customer's unpublished articles that have copy, a site and a target link. */
export function clientPublishableArticlesOf(
  articles: Array<PublishingArticle>,
  clientFilter: string,
) {
  return clientFilter === "all"
    ? []
    : articles.filter(
        (article) =>
          article.customer_name?.trim() === clientFilter &&
          article.status !== "published" &&
          Boolean(
            article.title &&
            article.content?.length &&
            article.site_id &&
            article.target_url,
          ),
      );
}
