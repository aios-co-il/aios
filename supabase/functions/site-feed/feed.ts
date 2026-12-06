/**
 * The published content of one site, for the site app in landing-pages. Public: it returns only
 * what visitors already see, and never a draft.
 */
import type { DbClient } from "../_shared/supabase-clients.ts";
import type { Tables } from "../_shared/database.types.ts";
import { isValidPreviewToken } from "../_shared/site-write/preview.ts";
import { SITE_SCHEMA_HASH } from "./schema-hash.ts";

type SiteRow = Pick<Tables<"site_sites">, "id" | "tenant_id" | "key">;

/** One document as the feed shows it: its published content, or its draft in a preview. */
interface FeedRow {
  kind: string;
  slug: string;
  version: number | null;
  publishedAt: string | null;
  content: unknown;
}

/** Where the feed reads from; the tests pass a fake. */
export interface FeedSource {
  findSite(siteId: string): Promise<SiteRow | null>;
  publishedDocuments(site: SiteRow): Promise<Array<FeedRow>>;
  draftDocuments(site: SiteRow): Promise<Array<FeedRow>>;
  isPreviewToken(site: SiteRow, token: string): Promise<boolean>;
}

const PUBLISHED_HEADERS = {
  "Content-Type": "application/json",
  // The site app caches for 60 seconds too, so a publish shows within about a minute.
  "Cache-Control": "public, max-age=60, s-maxage=60",
  "Access-Control-Allow-Origin": "*",
};

// Drafts are never cached anywhere.
const PREVIEW_HEADERS = {
  ...PUBLISHED_HEADERS,
  "Cache-Control": "private, no-store",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Answers `GET ?site_id=<uuid>` with the site's published documents and the schema hash. With
 * `&preview=<token>` and a valid preview token for that site it answers with the drafts instead,
 * uncached; an invalid token is a 403.
 */
export async function handleSiteFeed(
  request: Request,
  source: FeedSource,
): Promise<Response> {
  if (request.method !== "GET") {
    return reply(405, { error: "method_not_allowed" });
  }

  const siteId = new URL(request.url).searchParams.get("site_id") ?? "";
  if (!UUID.test(siteId)) {
    console.warn("site-feed: refused site_id", JSON.stringify(siteId));
    return reply(400, { error: "site_id_required" });
  }

  try {
    const site = await source.findSite(siteId);
    if (!site) {
      return reply(404, { error: "site_not_found" });
    }

    const token = new URL(request.url).searchParams.get("preview");
    if (token !== null && !(await source.isPreviewToken(site, token))) {
      return reply(403, { error: "preview_link_expired" });
    }

    const preview = token !== null;
    const documents = preview
      ? await source.draftDocuments(site)
      : await source.publishedDocuments(site);

    return reply(
      200,
      {
        site: { id: site.id, key: site.key },
        schemaHash: SITE_SCHEMA_HASH,
        preview,
        documents,
        generatedAt: new Date().toISOString(),
      },
      preview ? PREVIEW_HEADERS : PUBLISHED_HEADERS,
    );
  } catch (error) {
    console.error("site-feed: read failed", siteId, error);
    return reply(500, { error: "feed_unavailable" });
  }
}

/** Reads the site tables with the service role, each query keyed by the site's own tenant. */
export function databaseFeedSource(db: DbClient): FeedSource {
  return {
    async findSite(siteId) {
      const { data, error } = await db
        .from("site_sites")
        .select("id,tenant_id,key")
        .eq("id", siteId)
        .maybeSingle();
      if (error) {
        throw new Error(`site lookup failed: ${error.message}`);
      }
      return data;
    },

    async publishedDocuments(site) {
      const { data, error } = await db
        .from("site_documents")
        .select("kind,slug,published,published_version,published_at")
        .eq("site_id", site.id)
        .eq("tenant_id", site.tenant_id)
        .not("published", "is", null)
        .order("kind")
        .order("slug");
      if (error) {
        throw new Error(`document lookup failed: ${error.message}`);
      }
      return data.map((doc) => ({
        kind: doc.kind,
        slug: doc.slug,
        version: doc.published_version,
        publishedAt: doc.published_at,
        content: doc.published,
      }));
    },

    async draftDocuments(site) {
      const { data, error } = await db
        .from("site_documents")
        .select("kind,slug,draft,version,published_at")
        .eq("site_id", site.id)
        .eq("tenant_id", site.tenant_id)
        .order("kind")
        .order("slug");
      if (error) {
        throw new Error(`draft lookup failed: ${error.message}`);
      }
      return data.map((doc) => ({
        kind: doc.kind,
        slug: doc.slug,
        version: doc.version,
        publishedAt: doc.published_at,
        content: doc.draft,
      }));
    },

    isPreviewToken(site, token) {
      return isValidPreviewToken(db, site, token);
    },
  };
}

function reply(
  status: number,
  body: unknown,
  headers: Record<string, string> = PUBLISHED_HEADERS,
): Response {
  return new Response(JSON.stringify(body), { status, headers });
}
