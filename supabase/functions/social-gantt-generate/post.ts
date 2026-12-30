import type { DbClient } from "../_shared/supabase-clients.ts";

/** What the prompts use of a planned post. */
export type PlannedPost = { topic: string; platform: string };

/**
 * The tenant's planned post, or null when the request names none (the prompt
 * alone is used then). Throws when the tenant has no such post.
 */
export async function tenantPost(
  sb: Pick<DbClient, "from">,
  tenantId: string,
  postId: string | null | undefined,
): Promise<PlannedPost | null> {
  if (!postId) {
    return null;
  }
  const { data, error } = await sb
    .from("social_gantt_posts")
    .select("topic, platform")
    .eq("id", postId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    console.error("[social-gantt-generate] post lookup failed", error.message);
  }
  if (!data) {
    throw new Error("Post not found");
  }
  return data;
}
