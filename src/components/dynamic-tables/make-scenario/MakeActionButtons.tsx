import type { ReactNode } from "react";
import { Play, RefreshCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MakeScenarioForm } from "./useMakeScenarioForm";
import type { MakeSyncActions } from "./useMakeSyncActions";

/** A spinner while pending, else the given icon. */
function PendingIcon({ pending, icon }: { pending: boolean; icon: ReactNode }) {
  return pending ? <RefreshCw className="ml-2 h-4 w-4 animate-spin" /> : icon;
}

/** Sync button content: "syncing" while busy, else the label. */
function SyncLabel({ busy, label }: { busy: boolean; label: string }) {
  return busy ? (
    <>
      <RefreshCw className="ml-2 h-4 w-4 animate-spin" />
      מסנכרן...
    </>
  ) : (
    <>
      <RefreshCw className="ml-2 h-4 w-4" />
      {label}
    </>
  );
}

/**
 * Save (when edited), run the scenario (id but no webhook), and sync: through
 * the scenario webhook with dates when one is set, else the table's own sync.
 */
export function MakeActionButtons({
  form,
  actions,
  onSync,
  isSyncing,
}: {
  form: MakeScenarioForm;
  actions: MakeSyncActions;
  onSync: () => void;
  isSyncing: boolean;
}) {
  const { saveSettingsMutation, runScenarioMutation, triggerWebhookMutation } =
    actions;
  const { webhookUrl } = form;
  const syncLabel = webhookUrl ? "סנכרן עם תאריכים" : "סנכרן עכשיו";
  const customIncomplete =
    form.syncDateRange === "custom" &&
    (!form.customStartDate || !form.customEndDate);
  return (
    <div className="flex justify-between gap-2 pt-4 border-t">
      {form.hasChanges && (
        <Button
          variant="outline"
          onClick={() => saveSettingsMutation.mutate()}
          disabled={saveSettingsMutation.isPending}
        >
          <PendingIcon
            pending={saveSettingsMutation.isPending}
            icon={<Save className="ml-2 h-4 w-4" />}
          />
          שמור הגדרות
        </Button>
      )}
      <div className="flex gap-2 mr-auto">
        {form.scenarioId && !webhookUrl && (
          <Button
            variant="outline"
            onClick={() => runScenarioMutation.mutate()}
            disabled={runScenarioMutation.isPending}
          >
            <PendingIcon
              pending={runScenarioMutation.isPending}
              icon={<Play className="ml-2 h-4 w-4" />}
            />
            הרץ סנריו
          </Button>
        )}
        {webhookUrl ? (
          <Button
            onClick={() => triggerWebhookMutation.mutate()}
            disabled={triggerWebhookMutation.isPending || customIncomplete}
          >
            <SyncLabel
              busy={triggerWebhookMutation.isPending}
              label={syncLabel}
            />
          </Button>
        ) : (
          <Button onClick={onSync} disabled={isSyncing}>
            <SyncLabel busy={isSyncing} label="סנכרן עכשיו" />
          </Button>
        )}
      </div>
    </div>
  );
}
