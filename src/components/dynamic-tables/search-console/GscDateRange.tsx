import { Search } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type GscDateFilter =
  "last_7_days" | "last_30_days" | "last_90_days" | "last_365_days" | "all";

const DATE_FILTER_LABELS: Record<GscDateFilter, string> = {
  last_7_days: "7 ימים",
  last_30_days: "חודש אחרון",
  last_90_days: "3 חודשים",
  last_365_days: "שנה",
  all: "הכל",
};

/** The date range label and its picker. */
export function GscDateRange({
  value,
  onChange,
}: {
  value: GscDateFilter;
  onChange: (value: GscDateFilter) => void;
}) {
  return (
    <div className="flex items-center justify-between flex-wrap gap-2">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Search className="h-4 w-4" />
        <span>
          טווח: <strong>{DATE_FILTER_LABELS[value]}</strong>
        </span>
      </div>
      <Select value={value} onValueChange={(v) => onChange(v as GscDateFilter)}>
        <SelectTrigger className="h-8 text-xs w-full min-w-0 sm:w-[160px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(DATE_FILTER_LABELS) as Array<GscDateFilter>).map(
            (k) => (
              <SelectItem key={k} value={k} className="text-xs">
                {DATE_FILTER_LABELS[k]}
              </SelectItem>
            ),
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
