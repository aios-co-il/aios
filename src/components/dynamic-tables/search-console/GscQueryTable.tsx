import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

import { formatGscCtrPercent } from "@/lib/gscFormat";

import { formatNumber } from "./formatNumber";
import { GscRankBadge } from "./GscRankBadge";
import type { GscQueryRow, GscSortColumn, RankOptions } from "./gscQueries";

const COLUMNS: Array<{ key: GscSortColumn; label: string }> = [
  { key: "position", label: "מיקום" },
  { key: "clicks", label: "קליקים" },
  { key: "impressions", label: "חשיפות" },
  { key: "ctr", label: "CTR" },
];

/** The query rows, sortable by each figure column. */
export function GscQueryTable({
  rows,
  rankOpts,
  sortBy,
  sortOrder,
  onSort,
}: {
  rows: Array<GscQueryRow>;
  rankOpts: RankOptions;
  sortBy: GscSortColumn;
  sortOrder: "asc" | "desc";
  onSort: (column: GscSortColumn) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/40">
            <th className="text-right py-2 px-3 font-medium">ביטוי</th>
            {COLUMNS.map(({ key, label }) => (
              <th
                key={key}
                className="text-center py-2 px-3 font-medium cursor-pointer hover:bg-muted/70 select-none whitespace-nowrap"
                onClick={() => onSort(key)}
              >
                {label}{" "}
                <SortIcon active={sortBy === key} sortOrder={sortOrder} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((query, index) => (
            <tr key={index} className="border-b hover:bg-muted/50">
              <td
                className="py-2 px-3 font-medium max-w-[300px] truncate"
                title={query.query}
              >
                {query.query.length > 60
                  ? query.query.substring(0, 60) + "..."
                  : query.query}
              </td>
              <td className="text-center py-2 px-3">
                <GscRankBadge
                  query={query.query}
                  position={query.position}
                  rankOpts={rankOpts}
                />
              </td>
              <td className="text-center py-2 px-3">
                {formatNumber(query.clicks)}
              </td>
              <td className="text-center py-2 px-3">
                {formatNumber(query.impressions)}
              </td>
              <td className="text-center py-2 px-3">
                {formatGscCtrPercent(query.ctr) ?? "—"}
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
    return <ArrowUpDown className="h-3 w-3 opacity-30 inline ml-1" />;
  }
  return sortOrder === "asc" ? (
    <ArrowUp className="h-3 w-3 text-primary inline ml-1" />
  ) : (
    <ArrowDown className="h-3 w-3 text-primary inline ml-1" />
  );
}
