import { format, parseISO } from "date-fns";
import { LineChart } from "lucide-react";
import { getCurrencySymbol, type CurrencyCode } from "@/lib/currency";
import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import { ReportTrendChart } from "../ReportTrendChart";
import type { ReportScopeData } from "../data/reportData";
import {
  addAdsFigures,
  emptyReportFigures,
  type ReportFigures,
} from "../metrics/reportFigures";
import { formatMetricValue, REPORT_METRICS } from "../metrics/reportMetrics";
import type { ReportMetricKey } from "../metrics/reportMetricTypes";

/** One row of a two-line trend chart. */
export type TrendRow = {
  day: string;
  value: number | null;
  compare: number | null;
};

/**
 * An ads amount day by day, a line per currency: the first currency in the
 * accent, the second in the neutral, each written in its own currency. Spend
 * set against the site's sales has no currency to draw, so it shows nothing.
 */
export function CurrencyTrendChart({
  scope,
  metric,
  currencies,
}: {
  scope: ReportScopeData;
  metric: ReportMetricKey;
  currencies: DashboardCurrencies;
}) {
  const main = REPORT_METRICS[metric];
  if (main.money?.(scope.figures) !== "ads") {
    return null;
  }
  const [first, second] = currencyDays(scope, currencies);
  const dates = [
    ...new Set([...first.days.keys(), ...second.days.keys()]),
  ].sort();
  if (dates.length < 2) {
    return null;
  }
  function valueOf(days: Map<string, ReportFigures>, date: string) {
    const figures = days.get(date);
    return figures ? main.compute(figures) : null;
  }
  const data: Array<TrendRow> = dates.map((date) => ({
    day: format(parseISO(date), "dd/MM"),
    value: valueOf(first.days, date),
    compare: valueOf(second.days, date),
  }));
  function nameOf(currency: CurrencyCode) {
    return `${main.label} (${getCurrencySymbol(currency)})`;
  }
  return (
    <ReportTrendChart
      title={`${main.label} לאורך התקופה, לפי מטבע`}
      icon={LineChart}
      data={data}
      xKey="day"
      valueKey="value"
      valueName={nameOf(first.currency)}
      compare={{
        key: "compare",
        name: nameOf(second.currency),
        format: (value) =>
          formatMetricValue(main.format, value, second.currency),
      }}
      format={(value) => formatMetricValue(main.format, value, first.currency)}
      axisFormat={(value) => Math.round(value).toLocaleString("he-IL")}
      height={220}
    />
  );
}

/** Each currency's days, the channels of one currency added up; two currencies. */
function currencyDays(
  scope: ReportScopeData,
  currencies: DashboardCurrencies,
): Array<{ currency: CurrencyCode; days: Map<string, ReportFigures> }> {
  const byCurrency = new Map<CurrencyCode, Map<string, ReportFigures>>();
  for (const { channel, daily } of scope.dailyByChannel) {
    const currency = currencies.byChannel[channel];
    const days = byCurrency.get(currency) ?? new Map();
    for (const { date, figures } of daily) {
      days.set(
        date,
        addAdsFigures(days.get(date) ?? emptyReportFigures(), figures),
      );
    }
    byCurrency.set(currency, days);
  }
  return [...byCurrency].map(([currency, days]) => ({ currency, days }));
}
