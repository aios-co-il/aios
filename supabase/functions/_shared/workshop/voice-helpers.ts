import { withBriefAnswers } from "./brief-answers.ts";
import { type Db } from "./db.ts";
import { type WorkshopDeps } from "./gate.ts";
import { asRecord, recordArtifact } from "./record.ts";
import { isAutoMode } from "./workshop-mode.ts";
import { savePayload } from "./project-io.ts";

/** What the voice menu needs: the sample voice, the user's words, auto mode, and saving a sample page or the chosen voice. */
export function voiceHelpers(
  supabase: Db,
  tenantId: string,
  itemId: string,
  payload: Record<string, unknown>,
  deps: WorkshopDeps,
) {
  return {
    voiceSample: deps.voiceSample,
    userText: deps.userText ?? null,
    auto: isAutoMode(payload),
    addSamplePage: async (title: string, path: string, voiceId: string) => {
      // One sample page per voice in a project, however often the menu is shown.
      const { data: existing } = await supabase
        .from("workshop_artifacts")
        .select("id")
        .eq("tenant_id", tenantId)
        .eq("item_id", itemId)
        .eq("kind", "narration")
        .eq("meta->>voice_id", voiceId)
        .eq("meta->>sample", "true")
        .limit(1)
        .maybeSingle();
      if (existing) {
        return;
      }
      await recordArtifact(supabase, {
        tenantId,
        itemId,
        kind: "narration",
        folder: "voices",
        title,
        url: path,
        meta: { voice_id: voiceId, sample: true },
      });
    },
    saveVoice: (voiceId: string, voiceName: string) =>
      savePayload(
        supabase,
        tenantId,
        itemId,
        withBriefAnswers(
          {
            ...payload,
            video: { ...asRecord(payload.video), voice_id: voiceId },
          },
          { "קול קריינות": voiceName },
        ),
      ),
  };
}
