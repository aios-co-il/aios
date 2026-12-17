import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { GrokWebhookFields, type GrokWebhookForm } from "./GrokWebhookFields";
import { showWriteFailure } from "./showWriteFailure";
import {
  useLoadMeetingSummaryGrokSettings,
  useSaveMeetingSummaryGrokSettings,
} from "./useMeetingSummaryGrokSettings";

const EMPTY: GrokWebhookForm = {
  grok_webhook_url: "",
  grok_webhook_auth: "",
  grok_webhook_signature_header: "",
  grok_webhook_secret: "",
};

type Row = {
  enabled: boolean;
  fallback_minutes: number;
  grok_webhook_url: string | null;
  grok_webhook_auth: string | null;
  grok_webhook_signature_header: string | null;
  grok_webhook_secret_last4: string | null;
};

/** Per-tenant Grok Bot routine for automatic meeting summaries (מסכם פגישות). */
export function MeetingSummaryGrokCard({ tenantId }: { tenantId: string }) {
  const save = useSaveMeetingSummaryGrokSettings(tenantId);
  const row = useQuery({
    queryKey: ["meeting-summary-grok", tenantId],
    queryFn: useLoadMeetingSummaryGrokSettings(tenantId),
  });
  const [enabled, setEnabled] = useState(false);
  const [fallbackMinutes, setFallbackMinutes] = useState(15);
  const [form, setForm] = useState<GrokWebhookForm>(EMPTY);

  useEffect(() => {
    const data = row.data as Row | null;
    if (!data) {
      return;
    }
    setEnabled(data.enabled);
    setFallbackMinutes(data.fallback_minutes ?? 15);
    setForm({
      grok_webhook_url: data.grok_webhook_url ?? "",
      grok_webhook_auth:
        (data.grok_webhook_auth as GrokWebhookForm["grok_webhook_auth"]) ?? "",
      grok_webhook_signature_header: data.grok_webhook_signature_header ?? "",
      grok_webhook_secret: "",
    });
  }, [row.data]);

  return (
    <Card className="space-y-3 p-4" dir="rtl">
      <div>
        <h4 className="font-medium">מסכם פגישות (Grok Bot)</h4>
        <p className="text-sm text-muted-foreground">
          סיכומי פגישות אוטומטיים נשלחים לשגרת Grok Bot שלך לפני Claude, Cursor
          או המודל המקומי. ה-URL חייב להיות ב־api2.cursor.sh.
        </p>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="meeting-grok-enabled">פעיל בארגון</Label>
        <Switch
          id="meeting-grok-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="meeting-grok-fallback">
          דקות להמתנה לפני נפילה למסלול הישן
        </Label>
        <Input
          id="meeting-grok-fallback"
          type="number"
          min={5}
          max={120}
          value={fallbackMinutes}
          onChange={(e) => setFallbackMinutes(Number(e.target.value) || 15)}
        />
      </div>
      <GrokWebhookFields
        idPrefix="meeting-grok"
        form={form}
        secretLast4={
          (row.data as Row | null)?.grok_webhook_secret_last4 ?? null
        }
        onChange={setForm}
      />
      <Button
        size="sm"
        disabled={save.isPending}
        onClick={() =>
          save.mutate(
            { ...form, enabled, fallback_minutes: fallbackMinutes },
            {
              onSuccess: () => {
                toast.success("הגדרות מסכם הפגישות נשמרו");
                row.refetch();
                setForm((prev) => ({ ...prev, grok_webhook_secret: "" }));
              },
              onError: showWriteFailure,
            },
          )
        }
      >
        שמירה
      </Button>
    </Card>
  );
}
