import { spendBudget } from "../budget-ledger.ts";
import { estimateImages, imageFormatsFrom } from "../defaults.ts";
import { gatePaid } from "../gate.ts";
import { lookOf } from "../look.ts";
import { openPlaceholders } from "../placeholders.ts";
import { briefProject } from "../brief-project.ts";
import { loadProject, mirrorReferences, savePayload } from "../project-io.ts";
import { asRecord } from "../record.ts";
import { loadScenes } from "../scene-helpers.ts";
import { type ToolContext } from "../tool-context.ts";
import {
  creativeResult,
  generateCreativeImages,
} from "./make-creative-images.ts";
import { creativePrompt, creativeRunning } from "./make-creative-start.ts";

/** workshop_make_creative: one ad picture per format, after the briefing and the cost approval. */
export async function workshopMakeCreative(ctx: ToolContext) {
  const { supabase, tenantId, args, assertClientAccess, deps } = ctx;
  const itemId = String(args.item_id ?? "").trim();
  if (!itemId) {
    return { error: "item_id נדרש" };
  }
  if (!deps.generateImage) {
    return { error: "יצירת תמונות לא זמינה כאן" };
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
  const prompt = creativePrompt(args, project);
  if (!prompt) {
    return {
      error: "prompt נדרש: תיאור הוויזואל באנגלית (נושא, סגנון, תאורה)",
    };
  }
  if (project.payload.project_type === "video" && args.formats === undefined) {
    const scenes = await loadScenes(supabase, tenantId, itemId);
    if (scenes.some((scene) => !scene.still_asset_id)) {
      return {
        error:
          "זה פרויקט סרט עם סצנות שעוד אין להן תמונה. תמונות לסצנות נוצרות עם workshop_make_stills, לא עם workshop_make_creative. אם המשתמש ביקש במפורש תמונת מודעה נפרדת, קראי שוב עם formats.",
      };
    }
  }
  const brief = await briefProject(deps, project.payload, args, {
    kind: "static",
    save: (next) => savePayload(supabase, tenantId, itemId, next),
    needsEngine: true,
  });
  if ("gate" in brief) {
    return brief.gate;
  }
  await mirrorReferences(supabase, tenantId, itemId, args.reference_urls);
  if (
    brief.payload !== project.payload ||
    project.payload.workshop_last_prompt !== prompt
  ) {
    await savePayload(supabase, tenantId, itemId, {
      ...brief.payload,
      workshop_last_prompt: prompt,
    });
    project.payload = { ...brief.payload, workshop_last_prompt: prompt };
  }
  const look = lookOf(project.payload);
  const projectFormats = imageFormatsFrom(
    asRecord(project.payload.workshop).formats,
    imageFormatsFrom([project.payload.format], ["1:1"]),
  );
  const formats = imageFormatsFrom(args.formats, projectFormats).slice(0, 3);
  const estimate = estimateImages(formats);
  const gate = await gatePaid(
    supabase,
    tenantId,
    itemId,
    project.payload,
    {
      tool: "workshop_make_creative",
      engine: brief.engine ?? "auto",
      count: estimate.images,
      usd: estimate.usd,
    },
    args,
    deps,
    {
      formats,
      images: estimate.images,
      estimated_usd: estimate.usd,
      message: `הפקה של ${estimate.images} תמונות (${formats.join(", ")}) תעלה עד כ-$${estimate.usd}. מאשרים ומתחילים?`,
    },
  );
  if ("stop" in gate) {
    return gate.stop;
  }
  if (await creativeRunning(supabase, tenantId, itemId)) {
    return {
      success: true,
      already_running: true,
      message:
        "התמונות כבר בהכנה והן מופיעות בלוח לבד. אל תקראי שוב. לעדכון קראי ל-workshop_get_state.",
    };
  }
  project.payload = spendBudget(
    gate.payload,
    "workshop_make_creative",
    formats.length,
  );
  await savePayload(supabase, tenantId, itemId, project.payload);
  const holders = await openPlaceholders(
    supabase,
    tenantId,
    itemId,
    formats.map((format) => ({
      kind: "image" as const,
      title: `${project.title || "תמונה"} · ${format}`,
      meta: { format },
    })),
  );
  const artifacts: Array<Record<string, unknown>> = [];
  const job = {
    supabase,
    tenantId,
    itemId,
    title: project.title,
    prompt,
    look,
    formats,
    holders,
    engine: brief.engine,
    generateImage: deps.generateImage,
    artifacts,
  };
  if (deps.background && holders.every(Boolean)) {
    deps.background(generateCreativeImages(job).catch(() => []));
    return {
      success: true,
      started: true,
      pages: formats.length,
      message: `התחלתי ליצור ${formats.length} תמונות. הן מופיעות בלוח בעוד דקה בערך. אם משהו נכשל תופיע למשתמש הודעת שגיאה והעמוד לא נשאר בלוח. אמרי את זה למשתמש במשפט אחד ואל תקראי שוב לכלי.`,
      workshop: { event: "artifacts", item_id: itemId },
    };
  }
  const results = await generateCreativeImages(job);
  return creativeResult(results, artifacts, itemId);
}
