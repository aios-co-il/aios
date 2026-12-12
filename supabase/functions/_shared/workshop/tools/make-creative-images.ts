import { refundMissing, type WorkshopDeps } from "../gate.ts";
import { type ProjectLook } from "../look.ts";
import { stillPrompt } from "../still-prompt.ts";
import { failedPatch, settlePlaceholder } from "../placeholders.ts";
import { recordArtifact } from "../record.ts";
import { type Db } from "../db.ts";
import { type Format } from "../defaults.ts";
import { type ImageProvider } from "../image-providers.ts";

/**
 * Makes one picture per format into its placeholder page (a failed one shows its error), adds
 * each made page to artifacts, and refunds the budget of the pictures that were not made.
 */
export async function generateCreativeImages({
  supabase,
  tenantId,
  itemId,
  title,
  prompt,
  look,
  formats,
  holders,
  engine,
  generateImage,
  artifacts,
}: {
  supabase: Db;
  tenantId: string;
  itemId: string;
  title: string;
  prompt: string;
  look: ProjectLook;
  formats: Array<Format>;
  holders: Array<string | undefined>;
  engine: ImageProvider | null;
  generateImage: NonNullable<WorkshopDeps["generateImage"]>;
  artifacts: Array<unknown>;
}) {
  const results = await Promise.all(
    formats.map(async (format, index) => {
      try {
        const made = await generateImage(
          stillPrompt({
            visual: prompt,
            look,
            userReferences: look.references.length,
            hasAnchor: false,
            suffix: "",
          }),
          format,
          look.references,
          engine ?? undefined,
        );
        if (!made.image_url) {
          await settlePlaceholder(
            supabase,
            tenantId,
            holders[index],
            failedPatch(made.error ?? "לא התקבלה תמונה"),
          );
          return { format, ...made };
        }
        const meta = { prompt, format };
        const settled = await settlePlaceholder(
          supabase,
          tenantId,
          holders[index],
          {
            status: "ready",
            url: made.image_url,
            thumb_url: made.image_url,
            meta,
          },
        );
        artifacts.push(
          settled ??
            (await recordArtifact(supabase, {
              tenantId,
              itemId,
              kind: "image",
              title: `${title || "תמונה"} · ${format}`,
              url: made.image_url,
              meta,
            })),
        );
        return { format, ...made };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "יצירת התמונה נכשלה";
        await settlePlaceholder(
          supabase,
          tenantId,
          holders[index],
          failedPatch(message),
        );
        return { format, error: message };
      }
    }),
  );
  await refundMissing(
    supabase,
    tenantId,
    itemId,
    "workshop_make_creative",
    results.filter((result) => !result.image_url).length,
  );
  return results;
}

/** The tool's answer once the pictures are made: what was created and what failed, and why. */
export function creativeResult(
  results: Array<{ format: string; image_url?: string; error?: string }>,
  artifacts: Array<Record<string, unknown>>,
  itemId: string,
) {
  const failed = results.filter((result) => !result.image_url);
  return {
    success: artifacts.length > 0,
    created: artifacts.length,
    failed: failed.map((entry) => ({
      format: entry.format,
      error: entry.error ?? "לא התקבלה תמונה",
    })),
    artifacts,
    workshop: {
      event: "artifacts",
      item_id: itemId,
      artifact_id: artifacts[artifacts.length - 1]?.id,
    },
  };
}
