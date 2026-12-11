import { requestArticleJson } from "../llm/request-article-json.ts";
import type { AdminClient, ArticleRow, GeneratedArticle } from "../types.ts";
import { inspectArticle } from "./inspect.ts";
import {
  type ArticleContext,
  EDITOR_SYSTEM_PROMPT,
  editorUserPrompt,
  expandPrompt,
  fixPrompt,
  writerSystemPrompt,
  writerUserPrompt,
} from "./prompts.ts";
import { storeArticle } from "./store-article.ts";

/** One article to write, with the client and site rows it names. */
type ArticleJob = {
  admin: AdminClient;
  apiKey: string;
  tenantId: string;
  skinBlock: string;
  article: ArticleRow;
  client: unknown;
  site: unknown;
};

/** Drafts, edits, repairs once and checks the article, then stores it; throws when it still fails a check. */
export async function writeArticle(job: ArticleJob) {
  const { admin, apiKey, tenantId, skinBlock, article } = job;
  const keyword = String(article.primary_keyword ?? "").trim();
  const context = articleContext(job);

  const draft = await requestArticleJson(
    apiKey,
    writerSystemPrompt(skinBlock),
    writerUserPrompt(context, article),
    0.55,
  );
  const edited = await requestArticleJson(
    apiKey,
    EDITOR_SYSTEM_PROMPT,
    editorUserPrompt(context, draft),
    0.35,
  );
  const generated = await repairOnce(apiKey, article, context, edited, keyword);

  // Final deterministic pass after the last model response.
  const inspected = inspectArticle(generated, keyword);
  if (inspected.failures.length) {
    throw new Error(
      `כרמן לא החזירה מאמר מלא ותקין: ${inspected.failures.join(", ")}`,
    );
  }
  await storeArticle(admin, apiKey, tenantId, article.id, inspected, generated);
}

/** The facts both the writer and the editor work from. */
function articleContext({ article, client, site }: ArticleJob): ArticleContext {
  return {
    customer_name: article.customer_name,
    client,
    topic: article.proposed_topic,
    primary_keyword: article.primary_keyword,
    target_url: article.target_url,
    publishing_site: site,
    category: article.category,
  };
}

/** Sends a short or clichéd edit back to be expanded, or names any other failed check for one fix. */
async function repairOnce(
  apiKey: string,
  article: ArticleRow,
  context: ArticleContext,
  generated: GeneratedArticle,
  keyword: string,
) {
  const inspected = inspectArticle(generated, keyword);
  if (
    inspected.failures.includes("boilerplate") ||
    inspected.failures.some((f) => f.startsWith("word_count"))
  ) {
    return await requestArticleJson(
      apiKey,
      EDITOR_SYSTEM_PROMPT,
      expandPrompt(article, context, generated),
      0.3,
    );
  }
  if (inspected.failures.length) {
    return await requestArticleJson(
      apiKey,
      EDITOR_SYSTEM_PROMPT,
      fixPrompt(article, context, generated, inspected),
      0.2,
    );
  }
  return generated;
}
