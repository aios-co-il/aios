import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentTenant } from "@/hooks/useCurrentTenant";
import { AgencyDrillDialog } from "./cashflow/AgencyDrillDialog";
import { AgencySummaryTable } from "./cashflow/AgencySummaryTable";
import { BalanceChart } from "./cashflow/BalanceChart";
import { CashFlowHeader } from "./cashflow/CashFlowHeader";
import { CashFlowKpis } from "./cashflow/CashFlowKpis";
import { ForecastTable } from "./cashflow/ForecastTable";
import { buildBalanceChart } from "./cashflow/cashflowBalance";
import { cashflowCsv, downloadCashflowCsv } from "./cashflow/cashflowCsv";
import { monthKey, shiftMonth } from "./cashflow/cashflowFormat";
import {
  buildAgencyRows,
  buildForecast,
  sumTotals,
} from "./cashflow/cashflowMath";
import { useCashFlowData } from "./cashflow/useCashFlowData";
import { useCashFlowPayments } from "./cashflow/useCashFlowPayments";

/** The organization's monthly cash flow by agency, its 3-month forecast and running balance. */
export function CashFlowTab() {
  const { tenantId } = useCurrentTenant();
  const [selectedMonth, setSelectedMonth] = useState(monthKey(new Date()));
  const [drillAgency, setDrillAgency] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [chartAgency, setChartAgency] = useState<string>("all");
  const forecastMonths = useMemo(
    () => [1, 2, 3].map((i) => shiftMonth(selectedMonth, i)),
    [selectedMonth],
  );
  const monthsToFetch = useMemo(
    () => [selectedMonth, ...forecastMonths],
    [selectedMonth, forecastMonths],
  );
  const data = useCashFlowData(tenantId, selectedMonth, monthsToFetch);
  const payments = useCashFlowPayments(
    tenantId,
    selectedMonth,
    (clientId) => data?.clients.find((c) => c.id === clientId)?.name || "—",
  );
  const agencyRows = useMemo(() => (data ? buildAgencyRows(data) : []), [data]);
  const totals = useMemo(() => sumTotals(agencyRows), [agencyRows]);
  const forecast = useMemo(
    () => (data ? buildForecast(data, forecastMonths) : []),
    [data, forecastMonths],
  );
  const balance = useMemo(
    () => (data ? buildBalanceChart(data, chartAgency) : []),
    [data, chartAgency],
  );

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="rtl">
      <CashFlowHeader
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        onExport={() =>
          downloadCashflowCsv(cashflowCsv(agencyRows, totals), selectedMonth)
        }
      />
      <CashFlowKpis totals={totals} />
      <AgencySummaryTable
        selectedMonth={selectedMonth}
        rows={agencyRows}
        totals={totals}
        onOpenAgency={setDrillAgency}
      />
      <ForecastTable rows={agencyRows} forecast={forecast} />
      <BalanceChart
        selectedMonth={selectedMonth}
        rows={agencyRows}
        chartAgency={chartAgency}
        onChartAgencyChange={setChartAgency}
        points={balance}
      />
      <AgencyDrillDialog
        agency={drillAgency}
        onClose={() => setDrillAgency(null)}
        data={data}
        actions={payments}
      />
    </div>
  );
}
