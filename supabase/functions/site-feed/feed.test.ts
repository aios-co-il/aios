import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { type FeedSource, handleSiteFeed } from "./feed.ts";
import { SITE_SCHEMA_HASH } from "./schema-hash.ts";

const SITE_ID = "6f1c2a4e-1b7d-4c55-9a51-0f4b8e2d7c10";
const TENANT_ID = "0b6f7f0e-3a43-4a43-8f3e-6c1f4f2b9d21";

function feedUrl(siteId: string): string {
  return `https://example.invalid/site-feed?site_id=${siteId}`;
}

/** A source holding one site with one published page. */
function oneSite(
  overrides: Partial<FeedSource> = {},
): FeedSource & { reads: Array<string> } {
  const reads: Array<string> = [];

  return {
    reads,
    findSite(siteId) {
      reads.push(`site:${siteId}`);
      return Promise.resolve(
        siteId === SITE_ID
          ? { id: SITE_ID, tenant_id: TENANT_ID, key: "aios" }
          : null,
      );
    },
    publishedDocuments(site) {
      reads.push(`documents:${site.id}:${site.tenant_id}`);
      return Promise.resolve([
        {
          kind: "page",
          slug: "home",
          version: 3,
          publishedAt: "2026-12-06T10:00:00Z",
          content: { seo: { title: "AIOS" } },
        },
      ]);
    },
    draftDocuments(site) {
      reads.push(`drafts:${site.id}:${site.tenant_id}`);
      return Promise.resolve([
        {
          kind: "page",
          slug: "home",
          version: 4,
          publishedAt: null,
          content: { draft: true },
        },
      ]);
    },
    isPreviewToken(_site, token) {
      return Promise.resolve(token === "good");
    },
    ...overrides,
  };
}

describe("handleSiteFeed", () => {
  it("returns the published documents and the schema hash", async () => {
    const source = oneSite();

    const response = await handleSiteFeed(
      new Request(feedUrl(SITE_ID)),
      source,
    );
    const body = await response.json();

    assertEquals(response.status, 200);
    assertEquals(body.site, { id: SITE_ID, key: "aios" });
    assertEquals(body.schemaHash, SITE_SCHEMA_HASH);
    assertEquals(body.documents, [
      {
        kind: "page",
        slug: "home",
        version: 3,
        publishedAt: "2026-12-06T10:00:00Z",
        content: { seo: { title: "AIOS" } },
      },
    ]);
    assertEquals(source.reads, [
      `site:${SITE_ID}`,
      `documents:${SITE_ID}:${TENANT_ID}`,
    ]);
  });

  it("keeps the tenant out of the response", async () => {
    const response = await handleSiteFeed(
      new Request(feedUrl(SITE_ID)),
      oneSite(),
    );

    assertEquals((await response.text()).includes(TENANT_ID), false);
  });

  it("answers 404 for an unknown site", async () => {
    const response = await handleSiteFeed(
      new Request(feedUrl("00000000-0000-4000-8000-000000000000")),
      oneSite(),
    );

    assertEquals(response.status, 404);
    assertEquals(await response.json(), { error: "site_not_found" });
  });

  it("refuses a missing or malformed site id without reading", async () => {
    for (const siteId of ["", "aios", `${SITE_ID}'--`]) {
      const source = oneSite();

      const response = await handleSiteFeed(
        new Request(feedUrl(siteId)),
        source,
      );

      assertEquals(response.status, 400);
      assertEquals(source.reads, []);
    }
  });

  it("answers with uncached drafts to a valid preview token", async () => {
    const source = oneSite();

    const response = await handleSiteFeed(
      new Request(`${feedUrl(SITE_ID)}&preview=good`),
      source,
    );
    const body = await response.json();

    assertEquals(response.status, 200);
    assertEquals(response.headers.get("Cache-Control"), "private, no-store");
    assertEquals(body.preview, true);
    assertEquals(body.documents[0].content, { draft: true });
    assertEquals(source.reads, [
      `site:${SITE_ID}`,
      `drafts:${SITE_ID}:${TENANT_ID}`,
    ]);
  });

  it("refuses an invalid preview token without reading drafts", async () => {
    const source = oneSite();

    const response = await handleSiteFeed(
      new Request(`${feedUrl(SITE_ID)}&preview=bad`),
      source,
    );

    assertEquals(response.status, 403);
    assertEquals(source.reads, [`site:${SITE_ID}`]);
  });

  it("answers only GET", async () => {
    const response = await handleSiteFeed(
      new Request(feedUrl(SITE_ID), { method: "POST" }),
      oneSite(),
    );

    assertEquals(response.status, 405);
  });

  it("answers 500 with generic text when the read fails", async () => {
    const source = oneSite({
      publishedDocuments: () =>
        Promise.reject(new Error("document lookup failed: boom")),
    });

    const response = await handleSiteFeed(
      new Request(feedUrl(SITE_ID)),
      source,
    );

    assertEquals(response.status, 500);
    assertEquals(await response.json(), { error: "feed_unavailable" });
  });
});
