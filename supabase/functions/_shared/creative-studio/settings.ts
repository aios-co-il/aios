import {
  FORMATS,
  SCENE_ENGINES,
  SOUND_ENGINES,
  STILL_MODELS,
} from "./options.ts";
import { savePayload } from "./scenes-db.ts";
import { pick, text, type StudioCall } from "./values.ts";

/** update_studio_settings: changes format, style and engines on the project. */
export async function updateStudioSettings({
  supabase,
  tenantId,
  project,
  payload,
  video,
  args,
}: StudioCall) {
  const nextVideo = { ...video };
  const next = { ...payload };
  const changed: Array<string> = [];
  const format = pick(FORMATS, args.format);
  if (format) {
    next.format = format;
    changed.push(`פורמט ${format}`);
  }
  const style = text(args.visual_style, 80);
  if (style) {
    next.visual_style = style;
    changed.push(`סגנון ${style}`);
  }
  const stillModel = pick(STILL_MODELS, args.still_model);
  if (stillModel) {
    nextVideo.still_model =
      stillModel === "nano-banana-pro"
        ? "nano-banana-pro"
        : "gpt-image-2.5-sunburst";
    changed.push(`מודל פריימים ${stillModel}`);
  }
  const sceneEngine = pick(SCENE_ENGINES, args.scene_engine);
  if (sceneEngine) {
    nextVideo.scene_engine = sceneEngine;
    changed.push(`מנוע הנפשה ${sceneEngine}`);
  }
  const soundEngine = pick(SOUND_ENGINES, args.sound_engine);
  if (soundEngine) {
    nextVideo.sound_engine = soundEngine;
    changed.push(`סאונד ${soundEngine}`);
  }
  const voice = text(args.voice_id, 80);
  if (voice) {
    nextVideo.voice_id = voice;
    changed.push("קול קריינות");
  }
  if (changed.length === 0) {
    return { error: "לא נמסרה הגדרה תקינה לשינוי" };
  }
  next.video = nextVideo;
  await savePayload(supabase, tenantId, project, next);
  return { updated: true, changed };
}
