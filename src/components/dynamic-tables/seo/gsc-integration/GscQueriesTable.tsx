import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { formatGscNumber } from "./gscQueryFilters";
import { GscLangToggle } from "./GscLangToggle";
import { GscQueriesHead } from "./GscQueriesHead";
import { GscQueryRow } from "./GscQueryRow";
import {
  useGscQueriesTable,
  type GscQueriesTableProps,
} from "./useGscQueriesTable";

/** Search Console queries with language filter, search and sorting (first 200). */
export function GscQueriesTable(props: GscQueriesTableProps) {
  const table = useGscQueriesTable(props);
  const { sortedData } = table;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h4 className="text-sm font-medium flex items-center gap-1.5">
          <Search className="h-4 w-4" />
          ביטויי חיפוש ({formatGscNumber(sortedData.length)})
        </h4>
        <div className="flex items-center gap-2 flex-wrap">
          <GscLangToggle
            value={table.langFilter}
            counts={table.langCounts}
            onChange={table.setLangFilter}
          />
          <Input
            placeholder="חפש ביטוי..."
            value={table.searchFilter}
            onChange={(e) => table.setSearchFilter(e.target.value)}
            className="h-8 w-full min-w-0 sm:w-[200px] text-sm"
          />
        </div>
      </div>
      <div className="overflow-x-auto max-h-[500px] overflow-y-auto rounded-md border">
        <table className="w-full text-sm">
          <GscQueriesHead sort={table.sort} onSort={table.handleSortColumn} />
          <tbody>
            {sortedData.slice(0, 200).map((row, index) => (
              <GscQueryRow key={index} row={row} rankOpts={table.rankOpts} />
            ))}
          </tbody>
        </table>
      </div>
      {sortedData.length > 200 && (
        <p className="text-xs text-muted-foreground text-center">
          מציג 200 מתוך {formatGscNumber(sortedData.length)} ביטויים
        </p>
      )}
    </div>
  );
}
