import { Fragment } from "react";
import { MarkedCell } from "@/components/reports/PreviousPeriod/MarkedCell";
import { compareCellsFor } from "@/components/reports/PreviousPeriod/previousCells";
import type { ReportFigures } from "../metrics/reportFigures";
import {
  formatMetricValue,
  isMetricAvailable,
  REPORT_METRICS,
} from "../metrics/reportMetrics";
import {
  isSplitMetric,
  readReportMetric,
  type ReportMoney,
} from "../metrics/reportMoney";
import type { ReportMetricKey } from "../metrics/reportMetricTypes";
import { CELL } from "./reportCell";

/**
 * A cell per metric; a dash where the row cannot measure it. While the
 * previous period is compared, each is followed by its previous value;
 * `previous` is null for a campaign that did not run then. The change's arrow
 * and colour mark the current value. An amount split by currency has no
 * single previous value to compare, so that cell is a dash and unmarked.
 */
export function MetricCells({
  metrics,
  figures,
  money,
  previous,
}: {
  metrics: Array<ReportMetricKey>;
  figures: ReportFigures;
  money: ReportMoney;
  previous?: ReportFigures | null;
}) {
  const compared = compareCellsFor(figures, previous, CELL);
  return metrics.map((key) => {
    const metric = REPORT_METRICS[key];
    const split = isSplitMetric(key, figures, money);
    const available = isMetricAvailable(key, figures);
    const cells = compared(
      (data) => (split ? null : comparedValue(key, data)),
      (value) => formatMetricValue(metric.format, value, money.ads),
      GOOD_WHEN_DIRECTION[metric.goodWhen],
    );
    return (
      <Fragment key={key}>
        <MarkedCell className={CELL} mark={cells.mark}>
          {available ? readReportMetric(key, figures, money).text : "—"}
        </MarkedCell>
        {cells.previousCell}
      </Fragment>
    );
  });
}

/**
 * A metric's value as the comparison reads it: null where the figures cannot
 * measure it, and for a cost of 0, which only means nothing was bought (no
 * leads for a cost per lead), so it is no fall in cost to mark.
 */
function comparedValue(
  key: ReportMetricKey,
  figures: ReportFigures,
): number | null {
  const metric = REPORT_METRICS[key];
  if (!isMetricAvailable(key, figures)) {
    return null;
  }
  const value = metric.compute(figures);
  return metric.goodWhen === "down" && value === 0 ? null : value;
}

/** The report catalog's good direction as the comparison cell reads it. */
const GOOD_WHEN_DIRECTION = {
  up: "higher",
  down: "lower",
  either: "neutral",
} as const;
