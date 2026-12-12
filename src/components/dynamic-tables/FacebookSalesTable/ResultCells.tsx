import { facebookCostPerResult } from "@/lib/facebookResultMetric";
import { formatReportNumber } from "@/lib/reportNumber";

/**
 * The Meta result cells: its count (with the result's own label when the
 * column mixes kinds) and its cost, or a dash when it cannot be counted.
 */
export function ResultCells({
  result,
  showLabel,
  spend,
  countClass,
  costClass,
  money,
}: {
  result: { count: number | null; label: string | null };
  showLabel: boolean;
  spend: number;
  countClass: string;
  costClass: string;
  money: (amount: number, digits?: number) => string;
}) {
  return (
    <>
      <td className={countClass}>
        {result.count === null ? (
          "—"
        ) : (
          <>
            {formatReportNumber(result.count)}
            {showLabel && result.label && (
              <span className="block text-xs font-normal text-muted-foreground">
                {result.label}
              </span>
            )}
          </>
        )}
      </td>
      <td className={costClass}>
        {result.count
          ? money(facebookCostPerResult(spend, result.count), 1)
          : "—"}
      </td>
    </>
  );
}
