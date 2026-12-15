import type { SeoPayload } from "../seoPayload";

/** The SEO/GEO project the workflow studio works on. */
export type SeoGeoWorkItem = {
  id: string;
  title: string | null;
  payload: SeoPayload | null;
  client_id: string | null;
};

/** Query keys of a project's program, keywords and calendar entries. */
export function seoGeoKeys(workItemId: string) {
  return {
    programKey: ["seo-geo-program", workItemId],
    keywordsKey: ["seo-geo-keywords", workItemId],
    entriesKey: ["seo-geo-entries", workItemId],
  };
}

/** Why no program can be set up from here (another client's project, or no client), or null. */
export function programNoticeFor(
  workItem: SeoGeoWorkItem,
  clientId: string | null,
  loadingProgram: boolean,
  hasProgram: boolean,
) {
  return loadingProgram || hasProgram
    ? null
    : !workItem.client_id
      ? "שייכו את הפרויקט ללקוח כדי להגדיר תוכנית"
      : workItem.client_id !== clientId
        ? "הפרויקט הזה שייך ללקוח אחר"
        : null;
}
