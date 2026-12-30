import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useUserRole } from "@/hooks/useUserRole";
import { useWhatsappUnsubscribeMode } from "@/hooks/useWhatsappUnsubscribeMode";

const SWITCH_ID = "whatsapp-unsubscribe-reply";

/** Whether WhatsApp mailings end with "reply הסר" instead of the link. */
export function WhatsappUnsubscribeSetting() {
  const { mode, loaded, saving, setMode } = useWhatsappUnsubscribeMode();
  const { isOwner } = useUserRole();

  /** Saves the choice and says whether it was stored. */
  async function change(reply: boolean) {
    try {
      await setMode(reply ? "reply" : "link");
      toast.success("ההגדרה נשמרה");
    } catch (e) {
      console.error("Saving the WhatsApp unsubscribe mode failed", e);
      toast.error("שמירת ההגדרה נכשלה");
    }
  }

  return (
    <Card dir="rtl">
      <CardContent className="flex items-center justify-between gap-4 p-4">
        <div className="space-y-1">
          <Label htmlFor={SWITCH_ID}>דיוור וואטסאפ בלי קישור הסרה</Label>
          <p className="text-sm text-muted-foreground">
            במקום הקישור תופיע בסוף ההודעה השורה "להסרה מרשימת הדיוור השיבו:
            הסר". מי שמשיב "הסר" נכנס לרשימה השחורה. במייל הקישור נשאר.
          </p>
        </div>
        <Switch
          id={SWITCH_ID}
          checked={mode === "reply"}
          disabled={!isOwner || !loaded || saving}
          onCheckedChange={change}
        />
      </CardContent>
    </Card>
  );
}
