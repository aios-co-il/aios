import type { GaDateFilters } from "./GaDateFilters";
import type { GaReportModeToggle } from "./GaReportModeToggle";
import { logGaProps } from "./gaDashboardCases.test-fixture";

/** The date filters: logs props and exposes every callback as buttons. */
export function GaDateFiltersStub(props: Parameters<typeof GaDateFilters>[0]) {
  logGaProps("filters", props);
  return (
    <div>
      <button onClick={() => props.onDatePresetChange("last_14_days")}>
        p14
      </button>
      <button onClick={() => props.onDatePresetChange("custom")}>custom</button>
      <button onClick={() => props.onDatePresetChange("all")}>all</button>
      <button
        onClick={() =>
          props.onCustomDateRangeChange({
            from: new Date(2026, 9, 3),
            to: new Date(2026, 9, 9),
          })
        }
      >
        range
      </button>
      <button
        onClick={() =>
          props.onCustomDateRangeChange({
            from: new Date(2026, 9, 3),
            to: undefined,
          })
        }
      >
        half
      </button>
      <button
        onClick={() => props.onShowComparisonChange(!props.showComparison)}
      >
        compare
      </button>
      <button onClick={() => props.onCalendarOpenChange(!props.calendarOpen)}>
        calendar
      </button>
    </div>
  );
}

/** The mode toggle: logs props and switches the mode. */
export function GaModeStub(props: Parameters<typeof GaReportModeToggle>[0]) {
  logGaProps("mode", props);
  return (
    <button
      onClick={() =>
        props.onChange(props.reportMode === "leads" ? "ecommerce" : "leads")
      }
    >
      mode
    </button>
  );
}

/** Any other child: logs its props under `name`. */
export function GaNamedStub<Props extends { name: string }>({
  name,
  ...props
}: Props) {
  logGaProps(name, props);
  return <i>{name}</i>;
}
