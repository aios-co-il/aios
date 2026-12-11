import { useMemo, useRef, useState } from "react";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { buildMonthOptions, defaultMonth } from "./monthOptions";
import { useMonthlyActions } from "./useMonthlyActions";
import { useMonthlyEditor } from "./useMonthlyEditor";
import { useMonthlyReportData } from "./useMonthlyReportData";
import { useMonthlySave } from "./useMonthlySave";
import { useMonthlyShare } from "./useMonthlyShare";

/**
 * State of the SEO monthly-work tab. The tenant prefers the SEO report's
 * (shared-agency aware) and falls back to the current tenant.
 */
export function useSeoMonthlyWorkTab(clientId: string, tenantIdProp?: string) {
  const { tenantId: currentTenantId } = useCurrentTenant();
  const { user } = useCurrentUser();
  const tenantId = tenantIdProp || currentTenantId || "";
  const captureRef = useRef<HTMLDivElement>(null);
  const monthOptions = useMemo(() => buildMonthOptions(), []);
  const [selectedMonth, setSelectedMonth] = useState(() =>
    defaultMonth(monthOptions),
  );
  const data = useMonthlyReportData(clientId, tenantId, selectedMonth);
  const editor = useMonthlyEditor(data.row, data.isFetching, selectedMonth);
  const share = useMonthlyShare({
    data,
    clientId,
    tenantId,
    userId: user?.id,
    selectedMonth,
    status: editor.status,
    work: editor.work,
  });
  const saveMutation = useMonthlySave({
    data,
    editor,
    clientId,
    tenantId,
    userId: user?.id,
    selectedMonth,
    upsertShare: share.upsertShare,
  });
  const monthLabel =
    monthOptions.find((m) => m.value === selectedMonth)?.label || selectedMonth;
  const actions = useMonthlyActions({
    captureRef,
    currentTenantId,
    clientId,
    selectedMonth,
    monthLabel,
    dirty: editor.dirty,
    save: () => saveMutation.mutateAsync(),
    upsertShare: () => share.upsertShare(),
    snapshot: share.snapshot,
  });
  return {
    captureRef,
    monthOptions,
    selectedMonth,
    setSelectedMonth,
    monthLabel,
    data,
    editor,
    share,
    saveMutation,
    actions,
  };
}

/** Everything the monthly-work tab renders from. */
export type SeoMonthlyWorkView = ReturnType<typeof useSeoMonthlyWorkTab>;
