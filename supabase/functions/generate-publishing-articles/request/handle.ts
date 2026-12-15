import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAuth } from "../../_shared/security.ts";
import { writeArticles } from "../article/write-articles.ts";
import { regenerateImages } from "../images/regenerate.ts";
import { loadWritingSetup, SKIN_SLUGS } from "../llm/writing-setup.ts";
import type { AdminClient } from "../types.ts";
import { corsHeaders, respond } from "./http.ts";

/** Writes up to ten publishing articles of one tenant, or with `mode: "images"` redraws their images. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );

  try {
    const auth = await requireAuth(req);
    if (!auth) {
      return respond({ error: "Unauthorized" }, 401);
    }

    const body = await req.json();
    const articleIds = readArticleIds(body);
    if (!articleIds.length) {
      return respond({ error: "article_ids required" }, 400);
    }
    const imagesOnly = body.mode === "images";

    const { data: articles, error: articlesError } = await loadArticles(
      admin,
      articleIds,
    );
    if (articlesError) {
      throw articlesError;
    }
    if (!articles?.length) {
      return respond({ error: "Articles not found" }, 404);
    }
    if (new Set(articles.map((article) => article.tenant_id)).size !== 1) {
      return respond({ error: "Articles must belong to one tenant" }, 400);
    }

    const tenantId = articles[0].tenant_id;
    if (
      auth.kind === "user" &&
      !(await isMember(admin, tenantId, auth.userId))
    ) {
      return respond({ error: "Forbidden" }, 403);
    }

    const { openAiKey, skinBlock } = await loadWritingSetup(admin, tenantId);
    if (!openAiKey) {
      return respond({ error: "OpenAI API key חסר בהגדרות האינטגרציות" }, 400);
    }

    if (imagesOnly) {
      return respond(
        await regenerateImages(admin, openAiKey, tenantId, articles),
      );
    }

    const results = await writeArticles(
      admin,
      openAiKey,
      tenantId,
      skinBlock,
      articles,
    );
    return respond({
      generated: results.filter((result) => result.ok).length,
      failed: results.filter((result) => !result.ok).length,
      results,
      skin_slugs: SKIN_SLUGS,
    });
  } catch (error) {
    console.error("generate-publishing-articles error", error);
    return respond(
      { error: error instanceof Error ? error.message : String(error) },
      500,
    );
  }
}

/** The request's distinct string `article_ids`, at most ten. */
function readArticleIds(body: { article_ids?: unknown }): Array<string> {
  return Array.isArray(body.article_ids)
    ? [
        ...new Set(
          body.article_ids.filter(
            (id: unknown): id is string => typeof id === "string",
          ),
        ),
      ].slice(0, 10)
    : [];
}

/** The requested `publishing_articles` rows. */
function loadArticles(admin: AdminClient, articleIds: Array<string>) {
  return admin
    .from("publishing_articles")
    .select(
      "id,tenant_id,client_id,customer_name,primary_keyword,proposed_topic,target_url,category,site_id,status,title,excerpt,content",
    )
    .in("id", articleIds);
}

/** Whether the user belongs to the tenant. */
async function isMember(admin: AdminClient, tenantId: string, userId: string) {
  const { data: membership } = await admin
    .from("tenant_users")
    .select("user_id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  return Boolean(membership);
}
