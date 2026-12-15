import { format, parseISO } from "date-fns";
import { LineChart } from "lucide-react";
import type { DashboardCurrencies } from "@/lib/dashboardCurrencies";
import { ReportTrendChart } from "../ReportTrendChart";
import type { ReportScopeData } from "../data/reportData";
import {
  formatMetricValue,
  isMetricAvailable,
  REPORT_METRICS,
} from "../metrics/reportMetrics";
import type { ReportMetricKey } from "../metrics/reportMetricTypes";
import { isSplitMetric, reportMoneyOf } from "../metrics/reportMoney";
import { CurrencyTrendChart, type TrendRow } from "./CurrencyTrendChart";

interface MetricTrendChartProps {
  scope: ReportScopeData;
  metric: ReportMetricKey;
  compare?: ReportMetricKey;
  currencies: DashboardCurrencies;
}

/**
 * One metric day by day, with an optional second line. Nothing when the
 * scope has no days or no source for the metric (sessions without Analytics).
 * When the scope's platforms use different currencies, an amount is drawn as
 * a line per currency instead of one line that adds them.
 */
export function MetricTrendChart({
  scope,
  metric,
  compare,
  currencies,
}: MetricTrendChartProps) {
  const main = REPORT_METRICS[metric];
  const money = reportMoneyOf(scope.channels, currencies);
  if (isSplitMetric(metric, scope.figures, money)) {
    return (
      <CurrencyTrendChart
        scope={scope}
        metric={metric}
        currencies={currencies}
      />
    );
  }
  // The chart has one axis and one formatter, so a second line must share
  // the metric's unit (revenue against spend, not against clicks).
  const candidate = compare ? REPORT_METRICS[compare] : null;
  const second =
    candidate?.format === main.format &&
    compare &&
    !isSplitMetric(compare, scope.figures, money)
      ? candidate
      : null;
  const days = scope.daily.filter(({ figures }) =>
    isMetricAvailable(metric, figures),
  );
  if (days.length < 2) {
    return null;
  }
  const currency =
    main.money?.(scope.figures) === "site" ? money.site : money.ads;
  const data: Array<TrendRow> = days.map(({ date, figures }) => ({
    day: format(parseISO(date), "dd/MM"),
    value: main.compute(figures),
    compare: second ? second.compute(figures) : null,
  }));
  return (
    <ReportTrendChart
      title={
        second
          ? `${main.label} מול ${second.label}`
          : `${main.label} לאורך התקופה`
      }
      icon={LineChart}
      data={data}
      xKey="day"
      valueKey="value"
      valueName={main.label}
      compare={second ? { key: "compare", name: second.label } : undefined}
      format={(value) => formatMetricValue(main.format, value, currency)}
      height={220}
    />
  );
}
