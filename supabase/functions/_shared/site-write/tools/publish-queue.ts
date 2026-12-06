/**
 * The approval card for a site publish (docs/site-cms-plan.md decision 1): Claude and Carmen only
 * save drafts, so site_publish queues an `agent_direct_tool` row in agent_approval_queue.
 * carmen-approval-execute hands the approved row to run-ai-agent, which runs site_publish again
 * with approval.outOfBand and publishes exactly the version the card named.
 */
import type { DbClient } from "../../supabase-clients.ts";
import type { Json } from "../../database.types.ts";

const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

/** What the approved run publishes; stored as the row's tool_input. */
export interface PublishRequest {
  kind: string;
  slug: string;
  expected_version: number;
  actor_kind: "claude" | "carmen";
}

/** Queues the request, or returns the requester's open row for the same version. */
export async function queuePublish(
  db: DbClient,
  scope: { tenantId: string; requesterId: string; agentId: string | null },
  request: PublishRequest,
  card: { title: string; summary: string; previewUrl: string | null },
  now: Date = new Date(),
): Promise<{ approvalId: string; reused: boolean }> {
  const { data: open, error: openError } = await db
    .from("agent_approval_queue")
    .select("id, tool_input")
    .eq("tenant_id", scope.tenantId)
    .eq("status", "pending")
    .eq("tool_name", "site_publish")
    .eq("requested_by", scope.requesterId)
    .gt("expires_at", now.toISOString())
    .limit(20);
  // A failed lookup must not read as "none open" and queue a duplicate.
  if (openError) {
    throw new Error(`approval lookup failed: ${openError.message}`);
  }
  const same = (open ?? []).find((row) => {
    const input = (row.tool_input ?? {}) as Record<string, unknown>;
    return (
      input.kind === request.kind &&
      input.slug === request.slug &&
      input.expected_version === request.expected_version
    );
  });
  if (same) {
    return { approvalId: same.id, reused: true };
  }

  const { data, error } = await db
    .from("agent_approval_queue")
    .insert({
      tenant_id: scope.tenantId,
      agent_id: scope.agentId,
      requested_by: scope.requesterId,
      action_type: "agent_direct_tool",
      title: card.title,
      description: card.summary,
      tool_name: "site_publish",
      tool_input: request as unknown as Json,
      context: {
        source: "site_cms_publish",
        preview_url: card.previewUrl,
      } as Json,
      status: "pending",
      expires_at: new Date(now.getTime() + APPROVAL_TTL_MS).toISOString(),
    })
    .select("id")
    .single();
  if (error || !data?.id) {
    throw new Error(`approval insert failed: ${error?.message ?? "no id"}`);
  }
  return { approvalId: data.id, reused: false };
}
