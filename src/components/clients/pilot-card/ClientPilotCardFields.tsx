import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClientCampaigners } from "./useClientCampaigners";
import { WeeklyUpdateSwitch } from "./WeeklyUpdateSwitch";

/** Sunday (0) to Saturday (6), as clients.meeting_weekday stores them. */
export const MEETING_WEEKDAY_LABELS = [
  "ראשון",
  "שני",
  "שלישי",
  "רביעי",
  "חמישי",
  "שישי",
  "שבת",
] as const;

const NONE = "none";

type PilotCardPatch = {
  meeting_weekday?: number | null;
  responsible_campaigner_id?: string | null;
};

/**
 * The client's weekly meeting day and responsible campaigner, saved on change.
 * The responsible campaigner is picked from the client's own team, which the
 * database also requires.
 */
export function ClientPilotCardFields({ clientId }: { clientId: string }) {
  const queryClient = useQueryClient();
  const key = ["client-pilot-card", clientId];
  const { data: card } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("meeting_weekday, responsible_campaigner_id")
        .eq("id", clientId)
        .single();
      if (error) {
        throw error;
      }
      return data;
    },
  });
  const { data: team } = useClientCampaigners(clientId);
  // Removing a campaigner from the team clears the field in the database first.
  const responsible = (team ?? []).some(
    (row) => row.campaigner_id === card?.responsible_campaigner_id,
  )
    ? card?.responsible_campaigner_id
    : null;
  const save = useMutation({
    mutationFn: async (patch: PilotCardPatch) => {
      const { error } = await supabase
        .from("clients")
        .update(patch)
        .eq("id", clientId);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("נשמר בכרטיס הלקוח");
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (error) => {
      console.error("client pilot card save failed", error);
      toast.error("השמירה נכשלה");
    },
  });

  return (
    <div className="grid grid-cols-2 gap-4 pt-4 border-t">
      <div className="space-y-2">
        <Label>יום פגישה קבוע</Label>
        <Select
          value={card?.meeting_weekday?.toString() ?? NONE}
          onValueChange={(value) =>
            save.mutate({
              meeting_weekday: value === NONE ? null : Number(value),
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>לא נקבע</SelectItem>
            {MEETING_WEEKDAY_LABELS.map((label, day) => (
              <SelectItem key={label} value={day.toString()}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>קמפיינר אחראי</Label>
        <Select
          value={responsible ?? NONE}
          onValueChange={(value) =>
            save.mutate({
              responsible_campaigner_id: value === NONE ? null : value,
            })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>לא נקבע</SelectItem>
            {(team ?? []).map((row) => (
              <SelectItem key={row.campaigner_id} value={row.campaigner_id}>
                {row.campaigners?.full_name ?? "—"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <WeeklyUpdateSwitch clientId={clientId} />
    </div>
  );
}
