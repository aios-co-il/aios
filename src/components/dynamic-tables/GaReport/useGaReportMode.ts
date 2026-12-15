import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  resolveAnalyticsReportMode,
  type AnalyticsReportMode,
} from "@/lib/analyticsReportMode";

/** Where the chosen report mode is saved. */
interface ReportModeTargets {
  defaultReportMode?: AnalyticsReportMode;
  tableId?: string;
  relatedTableIds?: Array<string>;
  dashboardId?: string;
}

/** Saves the mode on the dashboard's settings, keeping its other keys. */
function saveDashboardMode(dashboardId: string, newMode: AnalyticsReportMode) {
  void supabase
    .from("crm_dashboards")
    .select("settings")
    .eq("id", dashboardId)
    .single()
    .then(async ({ data, error }) => {
      if (error) {
        console.error(error);
        return;
      }
      const currentSettings = (data?.settings as Record<string, unknown>) || {};
      const { error: updateError } = await supabase
        .from("crm_dashboards")
        .update({
          settings: { ...currentSettings, default_report_mode: newMode },
        })
        .eq("id", dashboardId);
      if (updateError) {
        console.error(updateError);
      }
    });
}

/**
 * The ecommerce/leads mode: leads by default, following the saved default
 * when it arrives, and saved on every GA table and the dashboard on change.
 */
export function useGaReportMode(targets: ReportModeTargets) {
  const { defaultReportMode, tableId, relatedTableIds, dashboardId } = targets;
  const [reportMode, setReportMode] = useState<AnalyticsReportMode>(
    resolveAnalyticsReportMode({ tableMode: defaultReportMode }),
  );
  useEffect(() => {
    if (!defaultReportMode) {
      return;
    }
    setReportMode(defaultReportMode);
  }, [defaultReportMode, dashboardId, tableId]);

  /** Shows the new mode and saves it everywhere it applies. */
  function changeReportMode(newMode: AnalyticsReportMode) {
    setReportMode(newMode);
    const tableIds = Array.from(
      new Set(
        [tableId, ...(relatedTableIds || [])].filter(Boolean) as Array<string>,
      ),
    );
    for (const id of tableIds) {
      supabase.functions
        .invoke("crm-tables", {
          method: "PATCH",
          body: {
            table_id: id,
            integration_settings: { default_report_mode: newMode },
          },
        })
        .catch(console.error);
    }
    if (dashboardId) {
      saveDashboardMode(dashboardId, newMode);
    }
  }

  return { reportMode, changeReportMode };
}
