import { Heart } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { AllowedActionsPicker } from "./heartbeat-settings/AllowedActionsPicker";
import { CampaignPulseCard } from "./heartbeat-settings/CampaignPulseCard";
import { HeartbeatLogList } from "./heartbeat-settings/HeartbeatLogList";
import { HeartbeatScheduleFields } from "./heartbeat-settings/HeartbeatScheduleFields";
import {
  allowedActionsOf,
  coreSettingsOf,
  type HeartbeatSettingsInput,
} from "./heartbeat-settings/heartbeatSettings";
import { useHeartbeatSettings } from "./heartbeat-settings/useHeartbeatSettings";

/**
 * Carmen heartbeat settings (tenant_heartbeat_settings) + recent heartbeat runs.
 * Self-contained: resolves the tenant itself, has no page chrome and no
 * viewport-height containers, so it can live in a page tab or a side panel.
 */
export function HeartbeatSettingsPanel() {
  const { tenantId } = useCurrentTenant();
  const { settings, logs, save } = useHeartbeatSettings(tenantId);

  /** Save the settings; `onSuccess` runs after this save only. */
  function saveSettings(input: HeartbeatSettingsInput, onSuccess?: () => void) {
    save.mutate(input, onSuccess ? { onSuccess } : undefined);
  }

  return (
    <div className="space-y-4" dir="rtl">
      <div className="bg-muted/30 rounded-xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Heart className="h-4 w-4 text-red-500" />
            הגדרות Heartbeat
          </h3>
          <Switch
            checked={settings?.enabled || false}
            onCheckedChange={(enabled) =>
              saveSettings({ ...coreSettingsOf(settings), enabled })
            }
          />
        </div>
        <p className="text-xs text-muted-foreground">
          כרמן סוקרת אוטומטית משימות פתוחות, מזהה חסומות, ושולחת תזכורות
        </p>

        <CampaignPulseCard
          settings={settings}
          saving={save.isPending}
          save={saveSettings}
        />
        <HeartbeatScheduleFields settings={settings} save={saveSettings} />
        <AllowedActionsPicker
          allowedActions={allowedActionsOf(settings)}
          onChange={(allowed_actions) =>
            saveSettings({ ...coreSettingsOf(settings), allowed_actions })
          }
        />
      </div>

      <HeartbeatLogList logs={logs} />
    </div>
  );
}
