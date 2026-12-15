/**
 * Carmen's tools for editing the AIOS marketing site (docs/site-cms-plan.md §3.7). They save
 * drafts only; site_publish opens an approval card. The names live here because run-ai-agent
 * dispatches them.
 */
export const SITE_TOOL_NAMES = [
  "site_list_documents",
  "site_get_document",
  "site_get_schema",
  "site_update_section",
  "site_add_section",
  "site_move_section",
  "site_hide_section",
  "site_update_theme",
  "site_create_post",
  "site_update_post",
  "site_upload_media_from_url",
  "site_preview_link",
  "site_publish",
] as const;

export type SiteToolName = (typeof SITE_TOOL_NAMES)[number];

export function isSiteTool(name: string): name is SiteToolName {
  return SITE_TOOL_NAMES.some((tool) => tool === name);
}
