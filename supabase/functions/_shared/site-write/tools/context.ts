/** What a site tool runs with, and the preview link every tool can hand back. */
import type { PublishRequest } from "./publish-queue.ts";
import type { SiteToolStore } from "./store.ts";

export interface SiteToolContext {
  actorUserId: string | null;
  actorKind: "claude" | "carmen";
  /** A person approved this run's publish card. */
  approved: boolean;
  /** The site's address, for preview links; null when not configured. */
  siteOrigin: string | null;
  open(actorKind: "claude" | "carmen"): Promise<SiteToolStore>;
  queuePublish(
    request: PublishRequest,
    card: { title: string; summary: string; previewUrl: string | null },
  ): Promise<{ approvalId: string; reused: boolean }>;
}

/** One tool call: its arguments, the store opened as the editor, and the context. */
export interface ToolCall {
  args: Record<string, unknown>;
  store: SiteToolStore;
  ctx: SiteToolContext;
}

export type SiteToolHandler = (call: ToolCall) => Promise<unknown>;

/** A preview link for `path`, or null when the site's address is not configured. */
export async function previewUrl(
  store: SiteToolStore,
  ctx: SiteToolContext,
  path: string,
): Promise<{ url: string | null; expiresAt: string | null }> {
  if (!ctx.siteOrigin) {
    return { url: null, expiresAt: null };
  }
  const { token, expiresAt } = await store.previewToken();
  const url = new URL("/api/preview", ctx.siteOrigin);
  url.searchParams.set("token", token);
  url.searchParams.set("path", path);
  return { url: url.toString(), expiresAt };
}
