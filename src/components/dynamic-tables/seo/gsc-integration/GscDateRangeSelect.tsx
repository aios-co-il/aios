import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DATE_RANGE_LABELS } from "./gscDateRange";
import type { GscDateRange } from "./gscTypes";

/** In-card picker of the date range to fetch. */
export function GscDateRangeSelect({
  value,
  onChange,
}: {
  value: GscDateRange;
  onChange: (range: GscDateRange) => void;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as GscDateRange)}>
      <SelectTrigger className="h-7 text-xs w-full min-w-0 sm:w-[130px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(DATE_RANGE_LABELS) as Array<GscDateRange>).map((k) => (
          <SelectItem key={k} value={k} className="text-xs">
            {DATE_RANGE_LABELS[k]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
