import { brandFromPayload, brandNameFromPayload } from "../compose/brand.ts";
import { captionStyleOf } from "../compose/motion-captions.ts";
import {
  filmFontOf,
  titleEmphasisOf,
  titleSizeOf,
  titleStyleOf,
} from "../compose/title-style.ts";
import {
  endCardBackgroundOf,
  endCardGlassOf,
  endCardStyleOf,
} from "../compose/film-look.ts";
import { sceneOverlayOf } from "../compose/scene-overlay.ts";
import { rowsOf } from "./rows.ts";
import type { PayloadRow, VideoRun } from "./types.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

/**
 * The film's settings on the run's work item, read for the run's tenant: the brand kit (colors,
 * font, logo, CTA) and the brand's name, the caption style (video.caption_style, "motion" unless
 * "karaoke"), whether the brief asked for trailer sound design (video.sound_design), whether
 * its pictures are finished designs to show whole (video.keep_design), how its scenes' text
 * enters, how large it is and how its key words are emphasised (video.title_style,
 * video.title_size, video.title_emphasis), its font (video.font), the graphics over its scenes'
 * pictures (video.scene_overlay), its closing card's design, what plays behind it and whether it
 * sits on glass (video.end_card_style, end_card_background, end_card_glass), and whether this run
 * may pay for the effects: only the assembly of a running production
 * (advance_video_production records its render_run_id), up to what its approved quote priced
 * them at (effectsQuotedUsd; workshop_produce_video puts estimate.sound_effects on the
 * production). Every other render, and a production quoted without them (the Video Studio's
 * own plan), is free (0).
 */
export async function loadFilmSettings(
  db: Pick<SupabaseRest, "select">,
  run: Pick<VideoRun, "id" | "item_id" | "tenant_id">,
) {
  const [row] = rowsOf<PayloadRow>(
    await db.select(
      "marketing_work_items",
      `id=eq.${encodeURIComponent(String(run.item_id))}&tenant_id=eq.${encodeURIComponent(run.tenant_id)}&select=payload`,
    ),
  );
  const production = row?.payload?.video?.production;
  return {
    brand: brandFromPayload(row?.payload),
    // Motion-graphic captions unless the film asks for karaoke lines.
    captionStyle: captionStyleOf(row?.payload?.video?.caption_style),
    brandName: brandNameFromPayload(row?.payload),
    soundDesign: row?.payload?.video?.sound_design === true,
    keepDesign: row?.payload?.video?.keep_design === true,
    titleStyle: titleStyleOf(row?.payload?.video?.title_style),
    titleSize: titleSizeOf(row?.payload?.video?.title_size),
    titleEmphasis: titleEmphasisOf(row?.payload?.video?.title_emphasis),
    font: filmFontOf(row?.payload?.video?.font),
    sceneOverlay: sceneOverlayOf(row?.payload?.video?.scene_overlay),
    endCardStyle: endCardStyleOf(row?.payload?.video?.end_card_style),
    endCardBackground: endCardBackgroundOf(
      row?.payload?.video?.end_card_background,
    ),
    endCardGlass: endCardGlassOf(row?.payload?.video?.end_card_glass),
    effectsQuotedUsd:
      production?.status === "running" &&
      String(production.render_run_id ?? "") === String(run.id)
        ? Math.max(0, Number(production.estimate?.sound_effects?.usd) || 0)
        : 0,
  };
}
