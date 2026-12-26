import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/** Whether the org has live meeting voice switched on (tenants.meeting_voice_enabled). */
function useMeetingVoiceEnabled(tenantId?: string | null) {
  return useQuery({
    queryKey: ["meeting-voice-enabled", tenantId],
    enabled: !!tenantId,
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tenants")
        .select("meeting_voice_enabled")
        .eq("id", tenantId as string)
        .maybeSingle();
      if (error) {
        throw error;
      }
      return Boolean(data?.meeting_voice_enabled);
    },
  });
}

/** "Live conversation" switch for the join dialog; shown only when the org has voice on. */
export function LiveVoiceToggle(props: {
  tenantId?: string | null;
  assistantName: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const enabled = useMeetingVoiceEnabled(props.tenantId);
  if (!enabled.data) {
    return null;
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border p-3">
      <div>
        <Label htmlFor="live-voice">שיחה חיה בפגישה</Label>
        <p className="text-xs text-muted-foreground">
          {props.assistantName} תשמע ותענה בקול. להשתיק: "{props.assistantName}{" "}
          תשתקי".
        </p>
      </div>
      <Switch
        id="live-voice"
        checked={props.checked}
        onCheckedChange={props.onChange}
      />
    </div>
  );
}
