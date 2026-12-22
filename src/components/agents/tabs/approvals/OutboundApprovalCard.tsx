import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useUserRole } from "@/hooks/useUserRole";
import {
  useOutboundApproval,
  useSaveOutboundApproval,
} from "./useOutboundApproval";

/** The org's "send only with approval" switch; only its owners change it. */
export function OutboundApprovalCard() {
  const { tenantId } = useCurrentTenant();
  const { isOwner, isAgencyOwner, isSuperAdmin } = useUserRole();
  const setting = useOutboundApproval(tenantId);
  const save = useSaveOutboundApproval(tenantId);
  const canManage = isOwner || isAgencyOwner || isSuperAdmin;

  return (
    <Card className="p-4" dir="rtl">
      <label className="flex items-start justify-between gap-3">
        <span className="space-y-1">
          <span className="block font-medium">לשלוח רק באישור</span>
          <span className="block text-sm text-muted-foreground">
            כשהמתג דולק, הודעת וואטסאפ לליד, ללקוח או למספר חופשי, ושינוי סטטוס
            של ליד, מחכים כאן לאישור ולא מתבצעים מיד. ההגדרה חלה על כל הסוכנים
            בארגון. הודעות לצוות והתשובה בשיחה עצמה לא מחכות.
            {!canManage && " רק בעלי הארגון יכולים לשנות."}
          </span>
          {setting.error && (
            <span className="block text-sm text-destructive">
              לא הצלחתי לטעון את ההגדרה: {setting.error.message}
            </span>
          )}
        </span>
        <Switch
          className="shrink-0"
          aria-label="לשלוח רק באישור"
          checked={setting.data ?? false}
          disabled={!canManage || setting.data === undefined || save.isPending}
          onCheckedChange={(required) => save.mutate(required)}
        />
      </label>
    </Card>
  );
}
