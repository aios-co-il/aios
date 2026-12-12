import { useState } from "react";
import { getDateFilter } from "./dateRange";
import type { DateRange } from "./types";

/** Date range and search state of the lead picker, shaped as its props. */
export function useLeadFilters(onDateRangeChanged: () => void) {
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<DateRange>("last_week");
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();
  return {
    dateFilter: getDateFilter(dateRange, customFrom, customTo),
    clearSearch: () => setSearchQuery(""),
    tabProps: {
      dateRange,
      onDateRangeChange: (range: DateRange) => {
        setDateRange(range);
        onDateRangeChanged();
      },
      customFrom,
      onCustomFromChange: setCustomFrom,
      customTo,
      onCustomToChange: setCustomTo,
      searchQuery,
      onSearchChange: setSearchQuery,
    },
  };
}
