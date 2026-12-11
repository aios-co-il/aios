/* eslint-disable @typescript-eslint/no-explicit-any -- error and settings shapes come from Supabase and Make */
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { resolveSyncDateRange } from "./makeSyncOptions";
import type { MakeApiSettings, MakeScenarioTable } from "./makeScenarioTypes";
import type { MakeScenarioForm } from "./useMakeScenarioForm";

/** Refetches the table and its records five seconds after a sync starts. */
function refreshAfterSync(
  queryClient: QueryClient,
  table: MakeScenarioTable | null,
) {
  setTimeout(() => {
    queryClient.invalidateQueries({
      queryKey: ["crm-records", table?.id, table?.tenant_id],
    });
    queryClient.invalidateQueries({
      queryKey: ["crm-tables", table?.tenant_id],
    });
  }, 5000);
}

/** POSTs the table id and sync window to the scenario's own webhook. */
async function triggerMakeWebhook(
  table: MakeScenarioTable | null,
  form: MakeScenarioForm,
) {
  if (!form.webhookUrl) {
    throw new Error("לא הוגדר Webhook URL");
  }
  const dateRange = resolveSyncDateRange(
    form.syncDateRange,
    form.customStartDate,
    form.customEndDate,
  );
  const response = await fetch(form.webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      table_id: table?.id,
      start_date: dateRange.start_date,
      end_date: dateRange.end_date,
    }),
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Webhook error: ${response.status} - ${errorText}`);
  }
  return response.json();
}

/** Runs the chosen scenario through the make-api function. */
async function runMakeScenario(
  scenarioId: string,
  api: MakeApiSettings | null,
) {
  if (!scenarioId || !api?.api_token) {
    throw new Error("חסרים פרטי סנריו או הגדרות Make");
  }
  const { data, error } = await supabase.functions.invoke("make-api", {
    body: {
      action: "run_scenario",
      api_token: api.api_token,
      team_id: api.team_id,
      region: api.region || "eu1",
      scenario_id: scenarioId,
    },
  });
  if (error) {
    throw error;
  }
  return data;
}

/** The panel's save, webhook-sync and run-scenario actions. */
export function useMakeSyncActions(
  table: MakeScenarioTable | null,
  settings: any,
  form: MakeScenarioForm,
  makeApiSettings: MakeApiSettings | null,
) {
  const queryClient = useQueryClient();

  const saveSettingsMutation = useMutation({
    mutationFn: async () => {
      if (!table?.id) {
        throw new Error("No table");
      }
      const { error } = await supabase
        .from("crm_tables")
        .update({
          integration_settings: {
            ...settings,
            make_scenario_id: form.scenarioId || null,
            sync_schedule: form.syncSchedule,
            make_webhook_url: form.webhookUrl || null,
            default_sync_range: form.syncDateRange,
          },
        })
        .eq("id", table.id);
      if (error) {
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["crm-tables", table?.tenant_id],
      });
      toast.success("ההגדרות נשמרו בהצלחה");
      form.setHasChanges(false);
    },
    onError: (error: any) => {
      toast.error("שגיאה בשמירת ההגדרות: " + error.message);
    },
  });

  const triggerWebhookMutation = useMutation({
    mutationFn: () => triggerMakeWebhook(table, form),
    onSuccess: () => {
      toast.success("הסנכרון הופעל! הנתונים יתעדכנו בקרוב.");
      refreshAfterSync(queryClient, table);
    },
    onError: (error: any) => {
      toast.error("שגיאה בהפעלת הסנכרון: " + error.message);
    },
  });

  const runScenarioMutation = useMutation({
    mutationFn: () => runMakeScenario(form.scenarioId, makeApiSettings),
    onSuccess: () => {
      toast.success("הסנריו הורץ בהצלחה! הנתונים יתעדכנו בקרוב.");
      refreshAfterSync(queryClient, table);
    },
    onError: (error: any) => {
      toast.error("שגיאה בהרצת הסנריו: " + error.message);
    },
  });

  return { saveSettingsMutation, triggerWebhookMutation, runScenarioMutation };
}

/** The panel's mutations. */
export type MakeSyncActions = ReturnType<typeof useMakeSyncActions>;
