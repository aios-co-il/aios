import { MakeActionButtons } from "./make-scenario/MakeActionButtons";
import { MakeDateRangeField } from "./make-scenario/MakeDateRangeField";
import {
  MakeConnectionInfo,
  MakeLastSync,
  MakeSetupInstructions,
} from "./make-scenario/MakeInfoBlocks";
import { MakeScenarioPicker } from "./make-scenario/MakeScenarioPicker";
import { MakeScheduleField } from "./make-scenario/MakeScheduleField";
import {
  MakeReceiveWebhookField,
  MakeWebhookUrlField,
} from "./make-scenario/MakeWebhookFields";
import type { MakeScenarioSettingsProps } from "./make-scenario/makeScenarioTypes";
import { useMakeScenarioForm } from "./make-scenario/useMakeScenarioForm";
import { useMakeScenarios } from "./make-scenario/useMakeScenarios";
import { useMakeSyncActions } from "./make-scenario/useMakeSyncActions";

/**
 * Make.com sync settings of a CRM table: scenario, scenario webhook, sync
 * window and schedule, plus save, run and sync actions.
 */
export function MakeScenarioSettings({
  table,
  onSync,
  isSyncing,
}: MakeScenarioSettingsProps) {
  const settings = table?.integration_settings || {};
  const form = useMakeScenarioForm(settings);
  const { makeApiSettings, scenarios, loadingScenarios } = useMakeScenarios(
    table?.tenant_id,
  );
  const actions = useMakeSyncActions(table, settings, form, makeApiSettings);

  return (
    <div className="space-y-4">
      <MakeConnectionInfo settings={settings} />
      <MakeScenarioPicker
        scenarioId={form.scenarioId}
        onChange={form.setScenarioId}
        scenarios={scenarios}
        loading={loadingScenarios}
      />
      <MakeWebhookUrlField
        value={form.webhookUrl}
        onChange={form.setWebhookUrl}
      />
      <MakeDateRangeField form={form} />
      <MakeScheduleField
        value={form.syncSchedule}
        onChange={form.setSyncSchedule}
      />
      <MakeReceiveWebhookField tableId={table?.id} />
      {!form.webhookUrl && <MakeSetupInstructions />}
      {table?.integration_settings?.last_sync_at && (
        <MakeLastSync lastSyncAt={table.integration_settings.last_sync_at} />
      )}
      <MakeActionButtons
        form={form}
        actions={actions}
        onSync={onSync}
        isSyncing={isSyncing}
      />
    </div>
  );
}
