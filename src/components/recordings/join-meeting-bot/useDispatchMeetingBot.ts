import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { invokeErrorMessage } from "@/components/marketing/lib/invokeErrorMessage";
import type { JoinForm } from "./useJoinForm";

/** Sends the assistant's bot to the meeting through dispatch-meeting-bot, then resets the form and closes. */
export function useDispatchMeetingBot({
  tenantId,
  form,
  assistantName,
  botName,
  onDone,
}: {
  tenantId?: string | null;
  form: JoinForm;
  assistantName: string;
  botName: string;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const { targetType, targetId } = form;
  return useMutation({
    mutationFn: async () => {
      if (!tenantId) {
        throw new Error("לא נבחר ארגון");
      }
      const { data, error } = await supabase.functions.invoke(
        "dispatch-meeting-bot",
        {
          body: {
            tenant_id: tenantId,
            meeting_url: form.meetingUrl.trim(),
            summary_scope: targetType,
            client_id: targetType === "client" ? targetId || null : null,
            campaigner_ids:
              targetType === "campaigner" && targetId ? [targetId] : [],
            agency_id: targetType === "agency" ? targetId || null : null,
            meeting_topic: form.meetingTopic.trim() || null,
            ...(form.liveVoice ? { voice_mode: "live" } : {}),
          },
        },
      );
      if (error || data?.error) {
        throw new Error(
          await invokeErrorMessage(
            error,
            data,
            `שליחת ${assistantName} לפגישה נכשלה`,
          ),
        );
      }
      return data;
    },
    onSuccess: (data) => {
      toast({
        title: `${assistantName} מצטרפת לפגישה`,
        description:
          data.message || `אשרו את "${botName}" בחדר ההמתנה אם נדרש.`,
      });
      form.reset();
      onDone();
    },
    onError: (err: Error) => {
      toast({
        title: "שגיאה",
        description: err.message,
        variant: "destructive",
      });
    },
  });
}
