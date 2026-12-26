import type { Tables } from "@/integrations/supabase/types";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ELEVENLABS_VOICES } from "../../../../../supabase/functions/_shared/carmen/voices/elevenlabs-voices.ts";
import { Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Field, SectionHeader } from "./ProfileParts";

// =========================================================================
// Voice selector — Carmen's spoken voice for voice-note replies: the ElevenLabs voices
// the server lists, then OpenAI's. Self-contained save. NULL = the default voice.
// =========================================================================
const VOICE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "none", label: "🎙️ ברירת המחדל (דנית)" },
  ...ELEVENLABS_VOICES.map(({ id, label }) => ({
    value: id,
    label: `🎙️ ${label}`,
  })),
  { value: "shimmer", label: "🎙️ Shimmer — נשי, חם" },
  { value: "nova", label: "🎙️ Nova — נשי, אנרגטי" },
  { value: "coral", label: "🎙️ Coral — נשי, רך" },
  { value: "sage", label: "🎙️ Sage — נשי, רגוע" },
  { value: "alloy", label: "🎙️ Alloy — ניטרלי" },
  { value: "fable", label: "🎙️ Fable — חם, מספר סיפורים" },
  { value: "echo", label: "🎙️ Echo — גברי" },
  { value: "onyx", label: "🎙️ Onyx — גברי, עמוק" },
];

/** Save voice independently and invalidate the parent's tenant-scoped agent list. */
export function VoiceCard({
  agent,
  tenantId,
}: {
  agent: Tables<"ai_agents">;
  tenantId: string | null;
}) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);
  const current = agent.voice || "none";

  async function onChange(v: string) {
    setSaving(true);
    const { error } = await supabase
      .from("ai_agents")
      .update({ voice: v === "none" ? null : v })
      .eq("id", agent.id);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["ai-agents", tenantId] });
    toast.success("הקול עודכן");
  }

  return (
    <Card className="p-5">
      <SectionHeader
        icon={Volume2}
        title="קול"
        subtitle="הקול שבו כרמן תשיב בהודעות קוליות (TTS). דורש הפעלת מענה קולי בערוץ."
      />
      <div className="grid grid-cols-1 sm:grid-cols-[2fr_3fr] gap-4 items-start">
        <Field
          label="קול הסוכן"
          hint={saving ? "שומר..." : "נשמר מיד עם הבחירה"}
        >
          <Select value={current} onValueChange={onChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VOICE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="rounded-lg border bg-muted/30 p-3 text-xs text-muted-foreground">
          כרמן יכולה גם <strong>להבין</strong> הודעות קוליות שתשלח לה (תמלול
          אוטומטי). מענה קולי מופעל פר-ערוץ; כשהוא פעיל, כרמן תשיב בהקלטה בקול
          שנבחר.
        </div>
      </div>
    </Card>
  );
}
