import type { Json } from "../../_shared/database.types.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { TrackedKeyword } from "./check-keyword.ts";

/** A finished check of one keyword. */
export type CheckedKeyword = {
  position: number | null;
  foundUrl: string | null;
  serpFeatures: Array<string>;
  competitorsData: Array<Json>;
};

/**
 * Saves a keyword's new rank (with previous, change, best and worst) and a
 * history row; returns the row the bulk answer lists.
 */
export async function recordCheck(
  supabase: DbClient,
  kw: TrackedKeyword,
  check: CheckedKeyword,
): Promise<Record<string, unknown>> {
  const { position, foundUrl } = check;
  const previousPosition = kw.current_position;
  const positionChange =
    previousPosition && position ? previousPosition - position : null;

  const updateData: Record<string, unknown> = {
    previous_position: kw.current_position,
    current_position: position,
    position_change: positionChange,
    found_url: foundUrl,
    last_checked_at: new Date().toISOString(),
  };
  if (position) {
    if (!kw.best_position || position < kw.best_position) {
      updateData.best_position = position;
    }
    if (!kw.worst_position || position > kw.worst_position) {
      updateData.worst_position = position;
    }
  }

  await supabase
    .from("rank_tracking_keywords")
    .update(updateData)
    .eq("id", kw.id);
  await supabase.from("rank_tracking_history").insert({
    keyword_id: kw.id,
    position,
    url_found: foundUrl,
    serp_features: check.serpFeatures,
    competitors_data: check.competitorsData,
  });

  return {
    keyword_id: kw.id,
    keyword: kw.keyword,
    position,
    previous_position: previousPosition,
    position_change: positionChange,
    found_url: foundUrl,
  };
}
