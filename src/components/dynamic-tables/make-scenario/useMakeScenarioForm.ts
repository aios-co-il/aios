/* eslint-disable @typescript-eslint/no-explicit-any -- integration_settings is free-form JSON */
import { useEffect, useState } from "react";

/**
 * Holds the panel's editable settings and whether they differ from the
 * table's saved integration_settings.
 */
export function useMakeScenarioForm(settings: any) {
  const [scenarioId, setScenarioId] = useState(settings.make_scenario_id || "");
  const [syncSchedule, setSyncSchedule] = useState(
    settings.sync_schedule || "manual",
  );
  const [webhookUrl, setWebhookUrl] = useState(settings.make_webhook_url || "");
  const [syncDateRange, setSyncDateRange] = useState(
    settings.default_sync_range || "last_30_days",
  );
  const [customStartDate, setCustomStartDate] = useState<Date | undefined>(
    undefined,
  );
  const [customEndDate, setCustomEndDate] = useState<Date | undefined>(
    undefined,
  );
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    setHasChanges(
      scenarioId !== (settings.make_scenario_id || "") ||
        syncSchedule !== (settings.sync_schedule || "manual") ||
        webhookUrl !== (settings.make_webhook_url || "") ||
        syncDateRange !== (settings.default_sync_range || "last_30_days"),
    );
  }, [scenarioId, syncSchedule, webhookUrl, syncDateRange, settings]);

  return {
    scenarioId,
    setScenarioId,
    syncSchedule,
    setSyncSchedule,
    webhookUrl,
    setWebhookUrl,
    syncDateRange,
    setSyncDateRange,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    hasChanges,
    setHasChanges,
  };
}

/** The panel's form state. */
export type MakeScenarioForm = ReturnType<typeof useMakeScenarioForm>;
