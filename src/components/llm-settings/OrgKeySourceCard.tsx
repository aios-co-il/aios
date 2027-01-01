import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { OrgAppVoiceSwitch } from "./OrgAppVoiceSwitch";
import { OrgVoiceAgentSection } from "./OrgVoiceAgentSection";
import { useUserRole } from "@/hooks/useUserRole";
import { supabase } from "@/integrations/supabase/client";
import {
  type OrgKeySource,
  orgKeySourceKey,
  useOrgKeySource,
} from "@/hooks/useOrgKeySource";

const OPTIONS: Array<{ value: OrgKeySource; label: string; help: string }> = [
  {
    value: "aios",
    label: "המפתחות של מרקטינג קפטן",
    help: "העלות על מרקטינג קפטן, והמפתחות של הארגון לא בשימוש.",
  },
  {
    value: "org",
    label: "המפתחות של הארגון",
    help: "העלות על הארגון. מפתח שחסר לא מוחלף במפתח של מרקטינג קפטן.",
  },
];

/** The keys an org on its own keys needs for the chat, the calls and the voice notes. */
const NEEDED = [
  { key: "openai_api_key", name: "OpenAI" },
  { key: "elevenlabs_api_key", name: "ElevenLabs" },
];

type OrgKeySourceCardProps = {
  tenantId: string;
  /** The org's saved `llm` settings, to say which keys are missing. */
  settings: Record<string, string>;
};

/** The one setting of whose AI keys the org runs on. Only a super admin changes it (RLS too). */
export function OrgKeySourceCard({
  tenantId,
  settings,
}: OrgKeySourceCardProps) {
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useUserRole();
  const { data: source, isLoading, isError } = useOrgKeySource(tenantId);

  const save = useMutation({
    mutationFn: async (key_source: OrgKeySource) => {
      const { error } = await supabase
        .from("org_ai_keys")
        .upsert({ tenant_id: tenantId, key_source });
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("נשמר");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: orgKeySourceKey(tenantId) }),
        queryClient.invalidateQueries({
          queryKey: ["llm-connected-providers", tenantId],
        }),
      ]);
    },
    onError: (error: Error) => toast.error(`השמירה נכשלה: ${error.message}`),
  });

  if (isLoading) {
    return null;
  }
  const missing = NEEDED.filter(({ key }) => !settings[key]);

  return (
    <Card className="space-y-3 p-4">
      <div className="space-y-1">
        <h2 className="font-medium">על אילו מפתחות הארגון עובד</h2>
        <p className="text-sm text-muted-foreground">
          ההגדרה חלה על האפליקציה, הוואטסאפ, הצ'אט, ההודעות הקוליות והסוכנים.
          {!isSuperAdmin && " רק מנהל המערכת משנה אותה."}
        </p>
      </div>
      {isError ? (
        <p className="text-sm text-destructive">טעינת ההגדרה נכשלה.</p>
      ) : (
        <RadioGroup
          dir="rtl"
          aria-label="על אילו מפתחות הארגון עובד"
          value={source ?? ""}
          disabled={!isSuperAdmin || save.isPending}
          onValueChange={(value) => save.mutate(value as OrgKeySource)}
        >
          {OPTIONS.map(({ value, label, help }) => (
            <label key={value} className="flex items-start gap-3">
              <RadioGroupItem value={value} aria-label={label} />
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-sm text-muted-foreground">
                  {help}
                </span>
              </span>
            </label>
          ))}
        </RadioGroup>
      )}
      {source === null && (
        <p className="text-sm text-muted-foreground">
          טרם נבחר, והארגון עובד כמו לפני ההגדרה הזאת.
        </p>
      )}
      {source !== "aios" && missing.length > 0 && (
        <p className="text-sm text-muted-foreground">
          חסר בארגון מפתח {missing.map(({ name }) => name).join(" ומפתח ")}.
        </p>
      )}
      {isSuperAdmin && source === "aios" && (
        <OrgAppVoiceSwitch tenantId={tenantId} />
      )}
      {isSuperAdmin && <OrgVoiceAgentSection tenantId={tenantId} />}
    </Card>
  );
}
