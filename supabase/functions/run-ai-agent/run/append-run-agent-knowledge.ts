import type { RunState } from "./state.ts";

/** The most items, and characters, of an agent's knowledge one turn's prompt carries. */
export const KNOWLEDGE_ITEM_LIMIT = 50;
export const KNOWLEDGE_CHAR_LIMIT = 12_000;

export type KnowledgeItem = {
  title: string;
  content: string | null;
  kind: string;
  url: string | null;
};

/**
 * Gives the agent what its Knowledge tab holds (agent_knowledge_items), so an agent set up from
 * an org's own material answers from it. Only the run's tenant's items for this agent; a failed
 * read is logged and the turn goes on without them.
 */
export async function appendRunAgentKnowledge(
  run: RunState,
): Promise<Response | string | void> {
  const { data, error } = await run.supabase
    .from("agent_knowledge_items")
    .select("title, content, kind, url")
    .eq("tenant_id", run.resolvedTenantId)
    .eq("agent_id", run.agent.id)
    .order("updated_at", { ascending: false })
    .limit(KNOWLEDGE_ITEM_LIMIT);

  if (error) {
    console.error("[agent-knowledge] read failed", {
      agentId: run.agent.id,
      message: error.message,
    });
    return;
  }

  const section = knowledgePromptSection(data ?? []);
  if (section) {
    run.systemPrompt += `\n\n${section}`;
  }
}

/** The section's heading lines, counted in KNOWLEDGE_CHAR_LIMIT. */
const KNOWLEDGE_HEADER = [
  "## ידע של הסוכן",
  "ענה לפי הידע הזה. אם התשובה לא מופיעה בו, אל תמציא: אמור שתבדוק ותחזור.",
].join("\n");

/**
 * The prompt section for the items, newest first, within KNOWLEDGE_CHAR_LIMIT with its heading;
 * an item that no longer fits is skipped so smaller ones after it still do. "" when none fits.
 */
export function knowledgePromptSection(items: Array<KnowledgeItem>): string {
  const entries: Array<string> = [];
  let used = KNOWLEDGE_HEADER.length;

  for (const item of items) {
    const entry = knowledgeEntry(item);
    if (!entry || used + 1 + entry.length > KNOWLEDGE_CHAR_LIMIT) {
      continue;
    }
    entries.push(entry);
    used += 1 + entry.length;
  }

  return entries.length ? [KNOWLEDGE_HEADER, ...entries].join("\n") : "";
}

/** One item as "### title", its URL and its text; "" for an item with nothing to say. */
function knowledgeEntry(item: KnowledgeItem): string {
  const content = item.content?.trim() ?? "";
  const url = item.url?.trim() ?? "";
  if (!content && !url) {
    return "";
  }

  return [`### ${item.title.trim()}`, url ? `קישור: ${url}` : "", content]
    .filter(Boolean)
    .join("\n");
}
