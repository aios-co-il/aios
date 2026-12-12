import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { runWithConcurrency } from "./runWithConcurrency";
import {
  FN_BY_TYPE,
  isAhrefsReportTable,
  syncCategoryTable,
} from "./syncCategoryTable";
import { syncTrackedOnlyForTable } from "./syncTrackedOnly";
import {
  refreshCategoryQueries,
  toastSyncAllSummary,
  toastTrackedSummary,
} from "./syncSummary";
import type { CategoryTable } from "./types";

/** The category's syncable tables, sync state and the two sync actions. */
export function useCategorySync(tables: Array<CategoryTable>) {
  const queryClient = useQueryClient();
  const { tenantId } = useCurrentTenant();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isTrackedSyncing, setIsTrackedSyncing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const syncableTables = useMemo(
    () =>
      tables.filter(
        (t) => t.integration_type && FN_BY_TYPE[t.integration_type],
      ),
    [tables],
  );
  const ahrefsReportTables = useMemo(
    () => tables.filter(isAhrefsReportTable),
    [tables],
  );

  /** Syncs every syncable table, two at a time. */
  async function handleSyncAll() {
    if (syncableTables.length === 0) {
      toast.error("אין דוחות לסנכרון בקטגוריה זו");
      return;
    }
    setIsSyncing(true);
    setProgress({ done: 0, total: syncableTables.length });
    let success = 0;
    let failed = 0;
    await runWithConcurrency(syncableTables, 2, async (t) => {
      try {
        await syncCategoryTable(t);
        success++;
      } catch (e: unknown) {
        console.error(`[CategorySyncControl] sync failed for ${t.name}:`, e);
        failed++;
      } finally {
        // A failed ads sync still keeps the pieces written before it.
        void queryClient.invalidateQueries({
          queryKey: ["crm-records", t.id],
        });
        setProgress((p) => ({ ...p, done: p.done + 1 }));
      }
    });
    setIsSyncing(false);
    toastSyncAllSummary(success, failed);
    refreshCategoryQueries(queryClient, tenantId);
  }

  /** Pulls only tracked keywords for the SEO report tables, three at a time. */
  async function handleSyncTrackedOnly() {
    if (ahrefsReportTables.length === 0) {
      toast.error("אין דוחות Ahrefs בקטגוריה זו");
      return;
    }
    setIsTrackedSyncing(true);
    setProgress({ done: 0, total: ahrefsReportTables.length });
    let success = 0;
    let failed = 0;
    let totalTracked = 0;
    await runWithConcurrency(ahrefsReportTables, 3, async (t) => {
      try {
        const count = await syncTrackedOnlyForTable(t);
        totalTracked += count;
        success++;
      } catch (e: unknown) {
        console.error(
          `[CategorySyncControl] tracked-only sync failed for ${t.name}:`,
          e,
        );
        failed++;
      } finally {
        setProgress((p) => ({ ...p, done: p.done + 1 }));
      }
    });
    setIsTrackedSyncing(false);
    toastTrackedSummary(success, failed, totalTracked);
    refreshCategoryQueries(queryClient, tenantId);
  }

  return {
    syncableTables,
    ahrefsReportTables,
    isSyncing,
    isTrackedSyncing,
    progress,
    handleSyncAll,
    handleSyncTrackedOnly,
  };
}
