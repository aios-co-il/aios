import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CarmenReportRecipientsSection } from "../CarmenReportRecipients/CarmenReportRecipientsSection";
import { PulseAlertRulesButton } from "../PulseAlertRulesButton";
import { PulseDeliverySwitches } from "../PulseDeliverySwitches";
import {
  campaignPulseDeliveryOf,
  campaignPulseSettingsOf,
  coreSettingsOf,
  type HeartbeatSettingsInput,
  type HeartbeatSettingsRow,
} from "./heartbeatSettings";

/**
 * The campaign pulse box: its switch, who gets it, report recipients and
 * alert rules. Each control saves the core fields with its own.
 */
export function CampaignPulseCard({
  settings,
  saving,
  save,
}: {
  settings: HeartbeatSettingsRow | null | undefined;
  saving: boolean;
  save: (input: HeartbeatSettingsInput, onSuccess?: () => void) => void;
}) {
  /** The core fields plus the pulse switch, sent by every pulse control. */
  function withPulse() {
    return {
      ...coreSettingsOf(settings),
      ...campaignPulseSettingsOf(settings),
    };
  }

  return (
    <div className="rounded-lg border bg-background p-3 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <Label className="text-xs font-medium">
            בדיקת דופק: התראות מיידיות, תקינות וסיכום שבועי
          </Label>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            נתוני הדשבורד מתרעננים 5 פעמים ביום (כל 3 שעות, 07:00–19:00 בחורף,
            08:00–20:00 בקיץ) **בלי WA**. בראשון 07:30 — דופק (WA) + תקינות
            (WA); קמפיינרים scoped מכרמן הארגון.
          </p>
        </div>
        <Switch
          className="shrink-0"
          checked={settings?.campaign_pulse_enabled || false}
          onCheckedChange={(campaignPulseEnabled) =>
            save({
              ...withPulse(),
              campaign_pulse_enabled: campaignPulseEnabled,
            })
          }
        />
      </div>
      <PulseDeliverySwitches
        settings={settings}
        save={(patch) =>
          save({
            ...withPulse(),
            ...campaignPulseDeliveryOf(settings),
            ...patch,
          })
        }
      />
      <CarmenReportRecipientsSection />
      <PulseAlertRulesButton
        stored={settings?.pulse_alert_rules}
        saving={saving}
        save={(pulseAlertRules, onSuccess) =>
          // The mutation's own onError shows a failure.
          save(
            { ...withPulse(), pulse_alert_rules: pulseAlertRules },
            onSuccess,
          )
        }
      />
    </div>
  );
}
