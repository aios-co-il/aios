import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type WarmLine, errorText, invokeWarm } from "./warmApi";

type Props = WarmLine & {
  initialEnabled?: boolean;
  thanksText: string;
  onThanksTextChange: (text: string) => void;
};

/** Turns the line's thank-you auto reply on or off and edits its text. */
export function AutoReplyCard({
  tenantId,
  integrationId,
  initialEnabled,
  thanksText,
  onThanksTextChange,
}: Props) {
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(
    initialEnabled ?? false,
  );

  const autoReplyMutation = useMutation({
    mutationFn: async () =>
      invokeWarm({
        action: "configure_auto_reply",
        tenant_id: tenantId,
        integration_id: integrationId,
        enabled: autoReplyEnabled,
        thanks_text: thanksText,
        suppress_carmen: true,
      }),
    onSuccess: () => toast.success("הגדרות תגובה אוטומטית נשמרו"),
    onError: (e) => toast.error(errorText(e, "שגיאה")),
  });

  return (
    <div className="space-y-2 rounded-md border p-3">
      <Label className="font-medium">תגובה אוטומטית נכנסת</Label>
      <div className="flex items-center gap-2">
        <Checkbox
          checked={autoReplyEnabled}
          onCheckedChange={(v) => setAutoReplyEnabled(v === true)}
          id="warm-auto-reply"
        />
        <Label htmlFor="warm-auto-reply" className="text-sm font-normal">
          כשמישהו כותב למספר הזה — שלח תגובת תודה/אישור (וכבה כרמן על המספר)
        </Label>
      </div>
      <Textarea
        value={thanksText}
        onChange={(e) => onThanksTextChange(e.target.value)}
        rows={3}
        className="text-sm"
      />
      <Button
        size="sm"
        onClick={() => autoReplyMutation.mutate()}
        disabled={autoReplyMutation.isPending}
      >
        שמור תגובה אוטומטית
      </Button>
    </div>
  );
}
