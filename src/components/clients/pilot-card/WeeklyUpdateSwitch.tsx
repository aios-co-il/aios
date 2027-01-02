import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/**
 * clients.weekly_update_enabled: on, Carmen drafts a weekly update to the
 * client's group every Sunday and puts it in the approval queue.
 */
export function WeeklyUpdateSwitch({ clientId }: { clientId: string }) {
  const queryClient = useQueryClient();
  const key = ["client-weekly-update", clientId];
  const { data: enabled } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("clients")
        .select("weekly_update_enabled")
        .eq("id", clientId)
        .single();
      if (error) {
        throw error;
      }
      return data.weekly_update_enabled;
    },
  });
  const save = useMutation({
    mutationFn: async (value: boolean) => {
      const { error } = await supabase
        .from("clients")
        .update({ weekly_update_enabled: value })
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
      console.error("weekly update switch save failed", error);
      toast.error("השמירה נכשלה");
    },
  });

  return (
    <div className="col-span-2 flex items-center justify-between gap-4">
      <div className="space-y-1">
        <Label htmlFor={`weekly-update-${clientId}`}>עדכון שבועי ללקוח</Label>
        <p className="text-sm text-muted-foreground">
          בכל יום ראשון כרמן מכינה עדכון לקבוצת הלקוח, והוא יוצא רק אחרי אישור.
        </p>
      </div>
      <Switch
        id={`weekly-update-${clientId}`}
        checked={enabled ?? false}
        disabled={enabled === undefined || save.isPending}
        onCheckedChange={(value) => save.mutate(value)}
      />
    </div>
  );
}
