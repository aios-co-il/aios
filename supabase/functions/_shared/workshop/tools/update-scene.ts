/**
 * workshop_update_scene: changes one scene of the open film, the one the user selected on the
 * board or named ("סצנה 3"). Free: it only writes the scene. A new motion marks that scene's clip
 * alone for the next workshop_produce_video, and a new talking line is recorded and lip-synced
 * again there (both priced in its quote; scene-update.ts); a new frame description of a generated
 * picture queues that picture alone for workshop_make_stills. While the film is being produced
 * nothing is changed: the change would enter that production unpriced.
 */

import { PRODUCTION_LOCKED, productionRunning } from "../production.ts";
import { loadProject } from "../project-io.ts";
import { asRecord } from "../record.ts";
import { isSceneEngine } from "../scene-engine.ts";
import { SCENE_COLUMNS, loadScenes } from "../scene-helpers.ts";
import { sceneSummary } from "../scene-summary.ts";
import { type SceneRow, planSceneUpdate } from "../scene-update.ts";
import { type ToolContext } from "../tool-context.ts";
import { queueStillRedo, refreshStoryboardPage } from "./update-scene-board.ts";
import { findScene, isOwnPicture } from "./update-scene-find.ts";
import { sceneUpdateMessage } from "./update-scene-message.ts";

/** Runs workshop_update_scene: plans the change, writes the scene, queues its redo and says what changed. */
export async function workshopUpdateScene(ctx: ToolContext) {
  const { supabase, tenantId, args, assertClientAccess } = ctx;
  const itemId = String(args.item_id ?? "").trim();
  if (!itemId) {
    return { error: "item_id נדרש" };
  }
  if (!String(args.scene_id ?? "").trim() && args.scene_number == null) {
    return {
      error:
        "scene_id נדרש: הסצנה שהמשתמש בחר בלוח, או scene_number כשהוא אמר מספר סצנה.",
    };
  }
  const loaded = await loadProject(
    supabase,
    tenantId,
    itemId,
    assertClientAccess,
  );
  if ("error" in loaded) {
    return loaded;
  }
  const { project } = loaded;
  // While the film is being produced its scenes stay as they are: the running production would
  // lip-sync a new line, or miss its narration, with nothing priced for it. The board's own edit
  // (workshop_edit_scene_text) refuses too.
  if (productionRunning(asRecord(asRecord(project.payload.video).production))) {
    return { ...PRODUCTION_LOCKED };
  }
  const scenes = await loadScenes(supabase, tenantId, itemId);
  const found = findScene(scenes, args);
  if (!found) {
    return {
      error:
        scenes.length === 0
          ? "אין סצנות בפרויקט הזה עדיין."
          : `הסצנה לא נמצאה בפרויקט הזה (יש בו ${scenes.length} סצנות). קראי ל-workshop_get_state לרשימת הסצנות.`,
    };
  }
  const target = found.scene as SceneRow;
  const ownPicture = await isOwnPicture(supabase, tenantId, target);
  const engine = asRecord(project.payload.video).scene_engine;
  const plan = planSceneUpdate(target, args, {
    ownPicture,
    engine: isSceneEngine(engine) ? engine : null,
  });
  if ("error" in plan) {
    return plan;
  }

  let scene: SceneRow = target;
  if (Object.keys(plan.patch).length > 0) {
    const written = await supabase
      .from("marketing_video_scenes")
      .update(plan.patch)
      .eq("id", target.id)
      .eq("tenant_id", tenantId)
      .eq("item_id", itemId)
      .select(SCENE_COLUMNS)
      .maybeSingle();
    if (written.error) {
      return { error: written.error.message };
    }
    if (!written.data) {
      return { error: "הסצנה לא נמצאה בפרויקט הזה." };
    }
    scene = written.data as SceneRow;
  }
  if (plan.stillRedo) {
    await queueStillRedo(
      supabase,
      tenantId,
      itemId,
      project.payload,
      target.id,
    );
  }
  const pageId = await refreshStoryboardPage(
    supabase,
    tenantId,
    itemId,
    scene,
    project.payload.workshop_edit === true,
  );
  return {
    success: true,
    scene: sceneSummary(scene, found.number),
    changed: plan.changed,
    ...(plan.clipRedo ? { clip_redo: true } : {}),
    ...(plan.lineRedo ? { lipsync_redo: true } : {}),
    ...(plan.stillRedo ? { still_redo: true } : {}),
    message: sceneUpdateMessage(plan, found.number),
    workshop: {
      event: "artifacts",
      item_id: itemId,
      scene_id: target.id,
      ...(pageId ? { artifact_id: pageId } : {}),
    },
  };
}
