import { ArrowUpDown } from "lucide-react";
import type { GscQuerySort } from "./gscQueryFilters";
import type { GscKeywordData } from "./gscTypes";

const SORTABLE: Array<{ col: keyof GscKeywordData; label: string }> = [
  { col: "position", label: "מיקום" },
  { col: "clicks", label: "קליקים" },
  { col: "impressions", label: "חשיפות" },
  { col: "ctr", label: "CTR" },
];

/** Arrow showing whether and which way a column is sorted. */
function SortIcon({
  col,
  sort,
}: {
  col: keyof GscKeywordData;
  sort: GscQuerySort;
}) {
  if (sort.sortBy !== col) {
    return <ArrowUpDown className="h-3 w-3 opacity-30 inline ml-1" />;
  }
  return (
    <span className="inline ml-1 text-primary">
      {sort.sortOrder === "asc" ? "↑" : "↓"}
    </span>
  );
}

/** Sticky header row; clicking a numeric column sorts by it. */
export function GscQueriesHead({
  sort,
  onSort,
}: {
  sort: GscQuerySort;
  onSort: (col: keyof GscKeywordData) => void;
}) {
  return (
    <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
      <tr className="border-b">
        <th className="text-right py-2 px-3 font-medium">ביטוי</th>
        {SORTABLE.map(({ col, label }) => (
          <th
            key={col}
            className="text-center py-2 px-3 font-medium cursor-pointer hover:bg-muted select-none"
            onClick={() => onSort(col)}
          >
            {label} <SortIcon col={col} sort={sort} />
          </th>
        ))}
      </tr>
    </thead>
  );
}
