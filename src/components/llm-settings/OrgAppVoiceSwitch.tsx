import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";

/** Whether an org on AIOS's keys opens voice in the app to members without a personal key. */
async function readAppVoice(tenantId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("org_ai_keys")
    .select("aios_app_voice")
    .eq("tenant_id", tenantId)
    .single();
  if (error) {
    throw error;
  }
  return data.aios_app_voice;
}

/** For an org on AIOS's keys. Only a super admin changes it (RLS too). */
export function OrgAppVoiceSwitch({ tenantId }: { tenantId: string }) {
  const queryClient = useQueryClient();
  const queryKey = ["org-app-voice", tenantId];
  const { data: isOpen, isError } = useQuery({
    queryKey,
    queryFn: () => readAppVoice(tenantId),
  });

  const save = useMutation({
    mutationFn: async (aios_app_voice: boolean) => {
      const { error } = await supabase
        .from("org_ai_keys")
        .update({ aios_app_voice })
        .eq("tenant_id", tenantId)
        .select("tenant_id")
        .single();
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("נשמר");
      return queryClient.invalidateQueries({ queryKey });
    },
    onError: (error: Error) => toast.error(`השמירה נכשלה: ${error.message}`),
  });

  if (isError) {
    return <p className="text-sm text-destructive">טעינת הגדרת הקול נכשלה.</p>;
  }
  return (
    <label className="flex items-start gap-3 border-t pt-3">
      <Switch
        aria-label="קול באפליקציה על המפתחות של מרקטינג קפטן"
        checked={isOpen ?? false}
        disabled={isOpen === undefined || save.isPending}
        onCheckedChange={(next) => save.mutate(next)}
      />
      <span>
        <span className="block text-sm font-medium">
          שיחות קוליות והקראה באפליקציה
        </span>
        <span className="block text-sm text-muted-foreground">
          כשזה כבוי, מי שרוצה לדבר באפליקציה מזין מפתח OpenAI אישי בפרופיל שלו.
        </span>
      </span>
    </label>
  );
}
