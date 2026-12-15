import { toast } from "sonner";
import type { QueryClient } from "@tanstack/react-query";

/** Toasts the result of syncing all tables of a category. */
export function toastSyncAllSummary(success: number, failed: number): void {
  if (failed === 0) {
    toast.success(`סונכרנו ${success} דוחות בהצלחה`);
  } else if (success === 0) {
    toast.error(`הסנכרון נכשל עבור כל ${failed} הדוחות`);
  } else {
    toast.warning(`סונכרנו ${success} דוחות, ${failed} נכשלו`);
  }
}

/** Toasts the result of a tracked-keywords-only sync. */
export function toastTrackedSummary(
  success: number,
  failed: number,
  totalTracked: number,
): void {
  if (failed === 0) {
    toast.success(
      `סונכרנו ביטויים במעקב ב-${success} דוחות (${totalTracked} ביטויים סה״כ)`,
    );
  } else if (success === 0) {
    toast.error(`סנכרון ביטויים במעקב נכשל בכל ${failed} הדוחות`);
  } else {
    toast.warning(
      `סונכרנו ${success} דוחות (${totalTracked} ביטויים), ${failed} נכשלו`,
    );
  }
}

/** Refreshes the tables lists and reports so last_sync_at updates. */
export function refreshCategoryQueries(
  queryClient: QueryClient,
  tenantId: string | null | undefined,
): void {
  queryClient.invalidateQueries({ queryKey: ["crm-tables", tenantId] });
  queryClient.invalidateQueries({ queryKey: ["dynamic-tables", tenantId] });
  queryClient.invalidateQueries({ queryKey: ["ahrefs-reports", tenantId] });
  queryClient.invalidateQueries({ queryKey: ["ahrefs-reports"] });
}
