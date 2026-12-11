import type { Db } from "../db.ts";
import { savePayload } from "../project-io.ts";
import { asRecord } from "../record.ts";
import { REDO_KEY, stringList } from "../scene-helpers.ts";
import type { SceneRow } from "../scene-update.ts";
import { storyboardPageWith } from "../storyboard-text.ts";

/**
 * The storyboard page on the board shows the scenes as they were written: bring this scene up to
 * date there too, so the board refreshes (realtime on workshop_artifacts). Cosmetic: a failure
 * here never fails the change itself.
 */
export async function refreshStoryboardPage(
  supabase: Db,
  tenantId: string,
  itemId: string,
  scene: SceneRow,
  edit: boolean,
) {
  try {
    const { data } = await supabase
      .from("workshop_artifacts")
      .select("id, meta")
      .eq("tenant_id", tenantId)
      .eq("item_id", itemId)
      .eq("kind", "storyboard")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data?.id) {
      return null;
    }
    const meta = storyboardPageWith(data.meta, scene, edit);
    if (!meta) {
      return null;
    }
    const updated = await supabase
      .from("workshop_artifacts")
      .update({ meta })
      .eq("id", data.id)
      .eq("tenant_id", tenantId);
    return updated?.error ? null : String(data.id);
  } catch {
    return null;
  }
}

/**
 * A new description for a generated picture: only this picture waits for workshop_make_stills.
 * The payload is read again just before the write: a production that started meanwhile keeps
 * its video.production.
 */
export async function queueStillRedo(
  supabase: Db,
  tenantId: string,
  itemId: string,
  fallback: unknown,
  sceneId: string,
) {
  const fresh = await supabase
    .from("marketing_work_items")
    .select("payload")
    .eq("id", itemId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const payload = asRecord(fresh?.data?.payload ?? fallback);
  const waiting = stringList(payload[REDO_KEY]);
  if (!waiting.includes(sceneId)) {
    await savePayload(supabase, tenantId, itemId, {
      ...payload,
      [REDO_KEY]: [...waiting, sceneId],
    });
  }
}
