import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { GscQueryTable } from "./public-gsc/GscQueryTable";
import { GscSummaryCards } from "./public-gsc/GscSummaryCards";
import {
  DATE_FILTER_LABELS,
  type GscDateFilter,
  type GscRecord,
  type GscSortColumn,
  aggregateGscRecords,
  visibleGscQueries,
} from "./public-gsc/gscRows";

interface PublicGscViewProps {
  records: Array<GscRecord>;
}

/** A shared Search Console report: totals and a searchable query table. */
export function PublicGscView({ records }: PublicGscViewProps) {
  const [sortBy, setSortBy] = useState<GscSortColumn>("position");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [searchFilter, setSearchFilter] = useState("");
  const [dateFilter, setDateFilter] = useState<GscDateFilter>("last_7_days");

  const aggregated = useMemo(
    () => aggregateGscRecords(records, dateFilter),
    [records, dateFilter],
  );
  const sortedQueries = useMemo(
    () =>
      visibleGscQueries(aggregated.queries, searchFilter, sortBy, sortOrder),
    [aggregated, sortBy, sortOrder, searchFilter],
  );

  /** Flips the order on the current column; a new one starts best-first. */
  function handleSortColumn(column: GscSortColumn) {
    if (sortBy === column) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortOrder(column === "position" ? "asc" : "desc");
    }
  }

  if (records.length === 0) {
    return (
      <Card dir="rtl">
        <CardContent className="p-8 text-center text-muted-foreground">
          אין נתוני Search Console זמינים
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4" dir="rtl">
      <GscSummaryCards totals={aggregated.totals} />
      <Card>
        <CardHeader className="pb-2 flex-row items-center justify-between gap-3 flex-wrap">
          <CardTitle className="text-base">ביטויי חיפוש</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute right-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="חפש ביטוי..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="h-8 pr-8 w-[200px] text-sm"
              />
            </div>
            <Select
              value={dateFilter}
              onValueChange={(v) => setDateFilter(v as GscDateFilter)}
            >
              <SelectTrigger className="h-8 w-[140px] text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(DATE_FILTER_LABELS) as Array<GscDateFilter>).map(
                  (k) => (
                    <SelectItem key={k} value={k}>
                      {DATE_FILTER_LABELS[k]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <GscQueryTable
            rows={sortedQueries}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={handleSortColumn}
          />
        </CardContent>
      </Card>
    </div>
  );
}
