import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { formatGscCount, formatGscCtrPercent } from "@/lib/gscFormat";
import { type GscAggregateRow, visibleGscPosition } from "@/lib/gscPosition";

import type { GscSortColumn } from "./gscRows";
import { GscRankPill } from "../search-console/GscRankBadge";

interface GscQueryTableProps {
  rows: Array<GscAggregateRow>;
  sortBy: GscSortColumn;
  sortOrder: "asc" | "desc";
  onSort: (column: GscSortColumn) => void;
}

const COLUMNS: Array<{ key: GscSortColumn; label: string }> = [
  { key: "position", label: "מיקום" },
  { key: "clicks", label: "קליקים" },
  { key: "impressions", label: "חשיפות" },
  { key: "ctr", label: "CTR" },
];

/** The query table, sortable by each figure column. */
export function GscQueryTable({
  rows,
  sortBy,
  sortOrder,
  onSort,
}: GscQueryTableProps) {
  return (
    <div className="overflow-x-auto" dir="rtl">
      <table className="w-full text-sm table-fixed" dir="rtl">
        <colgroup>
          <col />
          <col className="w-24" />
          <col className="w-24" />
          <col className="w-24" />
          <col className="w-24" />
        </colgroup>
        <thead>
          <tr className="border-b bg-muted/50">
            <th className="text-right p-3 font-medium">ביטוי</th>
            {COLUMNS.map(({ key, label }) => (
              <th
                key={key}
                className="text-center p-3 font-medium cursor-pointer select-none"
                onClick={() => onSort(key)}
              >
                {label}{" "}
                <SortIcon active={sortBy === key} sortOrder={sortOrder} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.query}
              className="border-b last:border-0 hover:bg-muted/30"
            >
              <td className="p-3 text-right font-medium truncate">
                {row.query}
              </td>
              <td className="p-3 text-center">
                <GscRankPill
                  shown={visibleGscPosition(row.query, row.position)}
                  className="font-mono"
                />
              </td>
              <td className="p-3 text-center tabular-nums">
                {formatGscCount(row.clicks)}
              </td>
              <td className="p-3 text-center tabular-nums">
                {formatGscCount(row.impressions)}
              </td>
              <td className="p-3 text-center tabular-nums">
                {formatGscCtrPercent(row.ctr) ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The sort arrow of a column header. */
function SortIcon({
  active,
  sortOrder,
}: {
  active: boolean;
  sortOrder: "asc" | "desc";
}) {
  if (!active) {
    return <ArrowUpDown className="h-3 w-3 opacity-30 inline mx-1" />;
  }
  return sortOrder === "asc" ? (
    <ArrowUp className="h-3 w-3 text-primary inline mx-1" />
  ) : (
    <ArrowDown className="h-3 w-3 text-primary inline mx-1" />
  );
}
