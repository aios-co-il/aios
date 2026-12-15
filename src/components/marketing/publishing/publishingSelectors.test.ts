import { describe, expect, it } from "vitest";
import { createArticleSlug, articleLiveUrl } from "./articleUrls";
import { correlateSites, filterArticles } from "./publishingSelectors";
import type { PublishingArticle, PublishingSite, VercelProject } from "./types";

const site = {
  id: "s1",
  site_key: "site-01",
  base_url: "https://mag.co.il/",
  connection_id: null,
} as PublishingSite;

const project: VercelProject = {
  id: "p1",
  name: "aios-magazine-site-01",
  framework: null,
  domains: [
    { name: "a.vercel.app", verified: false },
    { name: "mag.co.il", verified: true },
  ],
  deployment: null,
};

describe("publishing selectors", () => {
  it("matches a project to its site by the site-NN name and picks the verified domain", () => {
    expect(correlateSites([project], [site])).toEqual([
      { project, site, primaryDomain: "mag.co.il" },
    ]);
  });

  it("filters articles by status and customer", () => {
    const articles = [
      { id: "1", status: "published", customer_name: "א " },
      { id: "2", status: "review", customer_name: "א" },
      { id: "3", status: "review", customer_name: "ב" },
    ] as Array<PublishingArticle>;

    expect(
      filterArticles(articles, "unpublished", "א").map((a) => a.id),
    ).toEqual(["2"]);
    expect(filterArticles(articles, "all", "all")).toHaveLength(3);
  });

  it("builds the slug and live address", () => {
    expect(createArticleSlug("  מדריך: השתלות!  ", "abcdef123456")).toBe(
      "מדריך-השתלות-abcdef12",
    );
    expect(articleLiveUrl(site, "x y")).toBe(
      "https://mag.co.il/articles/x%20y",
    );
    expect(articleLiveUrl(undefined, "x")).toBeNull();
  });
});
