import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

/** The pulse switches this group writes (tenant_heartbeat_settings). */
export type PulseDeliveryPatch = {
  campaign_pulse_weekly_digest_enabled?: boolean;
  campaign_pulse_deliver_to_campaigners?: boolean;
  campaign_pulse_deliver_to_team_managers?: boolean;
};

type PulseDeliverySettings = {
  campaign_pulse_enabled?: boolean | null;
  campaign_pulse_weekly_digest_enabled?: boolean | null;
  campaign_pulse_deliver_to_campaigners?: boolean | null;
  campaign_pulse_deliver_to_team_managers?: boolean | null;
} | null;

/**
 * Who gets the Sunday pulse digest: the weekly digest itself (off keeps the
 * instant alerts and the health digest), and the scoped campaigner and
 * team-manager digests.
 */
export function PulseDeliverySwitches({
  settings,
  save,
}: {
  settings: PulseDeliverySettings | undefined;
  save: (patch: PulseDeliveryPatch) => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
        <div className="min-w-0">
          <Label className="text-xs font-medium">
            סיכום הדופק השבועי ב-WA (ראשון 07:30)
          </Label>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            כיבוי עוצר רק את &quot;בדיקת דופק הושלמה&quot;; ההתראות המיידיות
            וסיכום התקינות ממשיכים.
          </p>
        </div>
        <Switch
          className="shrink-0"
          disabled={!settings?.campaign_pulse_enabled}
          checked={
            settings?.campaign_pulse_enabled === true &&
            settings?.campaign_pulse_weekly_digest_enabled !== false
          }
          onCheckedChange={(weeklyDigestEnabled) => {
            save({ campaign_pulse_weekly_digest_enabled: weeklyDigestEnabled });
          }}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
          <div className="min-w-0">
            <Label className="text-xs font-medium">שליחה לקמפיינרים</Label>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              דופק scoped לפי client_team
            </p>
          </div>
          <Switch
            className="shrink-0"
            checked={settings?.campaign_pulse_deliver_to_campaigners === true}
            onCheckedChange={(deliverToCampaigners) => {
              save({
                campaign_pulse_deliver_to_campaigners: deliverToCampaigners,
              });
            }}
          />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2">
          <div className="min-w-0">
            <Label className="text-xs font-medium">שליחה למנהלי PMM</Label>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              דופק scoped לפי סוכנות — כבוי כברירת מחדל
            </p>
          </div>
          <Switch
            className="shrink-0"
            checked={settings?.campaign_pulse_deliver_to_team_managers === true}
            onCheckedChange={(deliverToManagers) => {
              save({
                campaign_pulse_deliver_to_team_managers: deliverToManagers,
              });
            }}
          />
        </div>
      </div>
    </>
  );
}
