import type { SeoPayload } from "@/components/marketing/seo-geo/seoPayload";

/** One SEO/GEO project as the department lists it. */
export interface SeoItem {
  id: string;
  title: string | null;
  status: string;
  client_id: string | null;
  payload: SeoPayload | null;
  current_stage_id: string | null;
  updated_at: string;
}

/** The research an intake stored on a project, with missing lists empty. */
export interface IntakeResearch {
  competitors: Array<string>;
  keywordSeeds: Array<string>;
  notes: Array<string>;
  gaps: Array<string>;
}

/** The error's message, or the fallback when it is not an Error. */
export function message(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

/** Badge colors of a plan priority. */
export function priorityClass(priority?: string) {
  return priority === "high"
    ? "border-red-300 bg-red-50 text-red-700"
    : priority === "medium"
      ? "border-amber-300 bg-amber-50 text-amber-700"
      : "border-slate-300 bg-slate-50 text-slate-600";
}

/** The intake research of a project, or null when it has none. */
export function readIntakeResearch(
  item: SeoItem | null,
): IntakeResearch | null {
  const research = item?.payload?.seo_research;
  return research
    ? {
        competitors: research.competitors ?? [],
        keywordSeeds: research.keyword_seeds ?? [],
        notes: research.ai_visibility_notes ?? [],
        gaps: research.data_gaps ?? [],
      }
    : null;
}
