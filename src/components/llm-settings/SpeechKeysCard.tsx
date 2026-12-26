import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";

type SpeechKeysCardProps = {
  tenantId: string;
  /** The org's saved `llm` integration, or null before it has any key. */
  integration: { id: string; settings: Record<string, string> } | null;
};

/**
 * Whose keys pay for the org's WhatsApp voice notes (settings.speech_keys, read by
 * supabase/functions/_shared/voice/speech-keys.ts): AIOS's by default, the org's own when on.
 */
export function SpeechKeysCard({ tenantId, integration }: SpeechKeysCardProps) {
  const queryClient = useQueryClient();
  const settings = integration?.settings ?? {};
  const own = settings.speech_keys === "org";
  const ready = Boolean(settings.openai_api_key && settings.elevenlabs_api_key);

  const save = useMutation({
    mutationFn: async (useOwn: boolean) => {
      if (!integration) {
        return;
      }
      const { data, error } = await supabase
        .from("tenant_integrations")
        .update({
          settings: { ...settings, speech_keys: useOwn ? "org" : "aios" },
        })
        .eq("id", integration.id)
        .eq("tenant_id", tenantId)
        .select("id");
      if (error) {
        throw error;
      }
      if (!data?.length) {
        throw new Error("רק מי ששמר את המפתחות יכול לשנות את זה");
      }
    },
    onSuccess: () => {
      toast.success("נשמר");
      return queryClient.invalidateQueries({
        queryKey: ["llm-integration", tenantId],
      });
    },
    onError: (error: Error) => toast.error(`השמירה נכשלה: ${error.message}`),
  });

  return (
    <Card className="p-4">
      <label className="flex items-start justify-between gap-3">
        <span className="space-y-1">
          <span className="block font-medium">
            הודעות קוליות על המפתחות של הארגון
          </span>
          <span className="block text-sm text-muted-foreground">
            כשהמתג כבוי, AIOS משלמת על הקול, עד 100 תשובות קוליות ביום. כשהוא
            דולק, התמלול והתשובות הקוליות עובדים רק עם מפתחות ה-OpenAI
            וה-ElevenLabs של הארגון, בלי תקרה.
          </span>
          {!ready && !own && (
            <span className="block text-sm text-muted-foreground">
              כדי להדליק, צריך לשמור קודם את שני המפתחות.
            </span>
          )}
        </span>
        <Switch
          className="shrink-0"
          aria-label="הודעות קוליות על המפתחות של הארגון"
          checked={own}
          disabled={save.isPending || (!ready && !own)}
          onCheckedChange={(on) => save.mutate(on)}
        />
      </label>
    </Card>
  );
}
