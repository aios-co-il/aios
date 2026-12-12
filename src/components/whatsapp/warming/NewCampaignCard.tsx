import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { type WarmLine, errorText, invokeWarm, parsePhones } from "./warmApi";
import type { DraftInput } from "./useWarmDraft";

type Props = WarmLine & {
  thanksText: string;
  creating: boolean;
  onCreate: (input: DraftInput) => void;
};

/** Picks the audience, previews its size and creates a draft (no send). */
export function NewCampaignCard({
  tenantId,
  integrationId,
  thanksText,
  creating,
  onCreate,
}: Props) {
  const [audienceSource, setAudienceSource] = useState("prior_meta_chats");
  const [manualPhones, setManualPhones] = useState("");
  const [campaignName, setCampaignName] = useState("חימום מספר לידים");
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  const previewMutation = useMutation({
    mutationFn: async () =>
      invokeWarm({
        action: "preview_audience",
        tenant_id: tenantId,
        integration_id: integrationId,
        audience_source: audienceSource,
        manual_phones: parsePhones(manualPhones),
      }),
    onSuccess: (data) => {
      setPreviewCount(data.count ?? 0);
      toast.success(
        `נמצאו ${data.count ?? 0} נמענים (אחרי סינון מי שכבר אישר)`,
      );
    },
    onError: (e) => toast.error(errorText(e, "שגיאה")),
  });

  return (
    <div className="space-y-3 rounded-md border p-3">
      <Label className="font-medium">קמפיין חימום חדש</Label>
      <Input
        value={campaignName}
        onChange={(e) => setCampaignName(e.target.value)}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        <div>
          <Label className="text-xs">קהל יעד</Label>
          <Select value={audienceSource} onValueChange={setAudienceSource}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="prior_meta_chats">
                מי שכבר דיבר עם המספר (Meta)
              </SelectItem>
              <SelectItem value="clients_with_phone">
                לקוחות פעילים עם טלפון
              </SelectItem>
              <SelectItem value="manual">רשימת מספרים ידנית</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {previewCount !== null && (
          <div className="flex items-end">
            <Badge variant="outline">{previewCount} נמענים בתצוגה מקדימה</Badge>
          </div>
        )}
      </div>
      {audienceSource === "manual" && (
        <Textarea
          placeholder="מספר בכל שורה"
          value={manualPhones}
          onChange={(e) => setManualPhones(e.target.value)}
          rows={4}
          dir="ltr"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => previewMutation.mutate()}
          disabled={previewMutation.isPending}
        >
          תצוגה מקדימה
        </Button>
        <Button
          size="sm"
          onClick={() =>
            onCreate({
              name: campaignName,
              audienceSource,
              manualPhones,
              thanksText,
            })
          }
          disabled={creating}
        >
          צור טיוטה (בלי לשלוח)
        </Button>
      </div>
    </div>
  );
}
