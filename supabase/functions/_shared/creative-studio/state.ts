import { missingForStudio } from "./missing.ts";
import { loadScenes } from "./scenes-db.ts";
import { asRecord, isVideo, text, type StudioCall } from "./values.ts";

/** get_studio_state: the project, its brand, engines, scenes and variations, and what is missing. */
export async function getStudioState({
  supabase,
  tenantId,
  itemId,
  project,
  payload,
  video,
}: StudioCall) {
  const scenes = isVideo(payload)
    ? await loadScenes(supabase, tenantId, itemId)
    : [];
  const variations = Array.isArray(payload.variations)
    ? (payload.variations as Array<Record<string, unknown>>)
    : [];
  const copyCount = Array.isArray(payload.copy_variations)
    ? payload.copy_variations.length
    : text(payload.copy_text)
      ? 1
      : 0;
  return {
    item_id: project.id,
    title: project.title,
    mode: isVideo(payload) ? "video" : "static",
    format: payload.format ?? (isVideo(payload) ? "9:16" : "1:1"),
    visual_style: payload.visual_style ?? null,
    brand: {
      logo: !!payload.logo_url,
      style_references: Array.isArray(payload.style_references)
        ? payload.style_references.length
        : 0,
      brand_book: !!payload.brand_book,
      character: !!video.character_ref_url,
    },
    engines: isVideo(payload)
      ? {
          still_model:
            video.still_model === "nano-banana-pro"
              ? "nano-banana-pro"
              : "gpt-image-2.5-sunburst",
          scene_engine: video.scene_engine ?? "mock",
          sound_engine: video.sound_engine ?? "elevenlabs",
          voice_id: video.voice_id ?? null,
        }
      : undefined,
    production: asRecord(video.production).status ?? null,
    scenes: scenes.map((scene, index) => ({
      number: index + 1,
      // The id workshop_update_scene changes this scene by.
      scene_id: scene.id,
      title: scene.title,
      status: scene.status,
      duration_s: scene.duration_s,
      has_still: !!scene.still_asset_id,
      has_clip: !!scene.clip_asset_id,
      clip_outdated: scene.clip_stale === true,
      has_voice: !!scene.voice_asset_id,
      visual_prompt: text(scene.visual_prompt, 300),
      overlay_text: text(scene.overlay_text, 160),
      voiceover_text: text(scene.voiceover_text, 300),
      motion_prompt: text(scene.motion_prompt, 200),
      // A talking scene: the character says this line to the camera, lip-synced.
      ...(asRecord(scene.meta).lipsync === true
        ? {
            lipsync: true,
            dialogue: text(asRecord(scene.meta).dialogue, 300),
          }
        : {}),
    })),
    variations: variations.slice(0, 24).map((variation, index) => ({
      number: index + 1,
      id: variation.id,
      label: variation.copyLabel ?? variation.label ?? null,
      status: variation.status ?? null,
      layers: variation.liveText === true,
    })),
    copy_count: copyCount,
    missing: missingForStudio(payload, {
      scenes: scenes.length,
      copy: copyCount,
    }),
  };
}
