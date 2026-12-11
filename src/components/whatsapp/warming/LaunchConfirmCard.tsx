import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CONFIRM_PHRASE } from "./warmApi";
import type { WarmDraft } from "./useWarmDraft";

type Props = { draft: WarmDraft; campaignId: string; dispatching: boolean };

/** The typed confirmation that launches a draft's staged send. */
export function LaunchConfirmCard({ draft, campaignId, dispatching }: Props) {
  const { confirm, launchMutation } = draft;
  const busy = dispatching || launchMutation.isPending;

  return (
    <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50/60 p-3 dark:bg-amber-950/20">
      <p className="text-sm font-medium">אישור שליחה מבוקרת</p>
      <p className="text-xs text-muted-foreground">
        קמפיין <code dir="ltr">{campaignId.slice(0, 8)}</code> ·{" "}
        {draft.draftPending} נמענים
      </p>
      <div className="flex items-center gap-2">
        <Checkbox
          checked={confirm.understood}
          onCheckedChange={(v) => confirm.setUnderstood(v === true)}
          id="warm-understood"
        />
        <Label htmlFor="warm-understood" className="text-xs font-normal">
          אני מבין/ה שזו שליחת תבניות Meta בתשלום/מגבלה, ושלא אריץ מחדש על
          131049
        </Label>
      </div>
      <div>
        <Label className="text-xs">הקלידו בדיוק: {CONFIRM_PHRASE}</Label>
        <Input
          value={confirm.phrase}
          onChange={(e) => confirm.setPhrase(e.target.value)}
        />
      </div>
      <div>
        <Label className="text-xs">מספר נמענים לאישור</Label>
        <Input
          type="number"
          value={confirm.count}
          onChange={(e) => confirm.setCount(e.target.value)}
        />
      </div>
      <Button
        onClick={() => launchMutation.mutate()}
        disabled={!draft.canLaunch || launchMutation.isPending || dispatching}
      >
        {busy ? (
          <Loader2 className="ml-2 h-4 w-4 animate-spin" />
        ) : (
          <Play className="ml-2 h-4 w-4" />
        )}
        אשר והתחל שליחה מדורגת
      </Button>
    </div>
  );
}
