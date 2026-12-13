import { createElement, type ReactNode } from "react";

type StubProps = Record<string, unknown> & { children?: ReactNode };

/** Props as stable text: functions by name only, children rendered separately. */
function propsText(props: StubProps): string {
  const entries = Object.entries(props)
    .filter(([key]) => key !== "children")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => [
      key,
      typeof value === "function" ? "[function]" : value,
    ]);
  return JSON.stringify(Object.fromEntries(entries));
}

/** A recharts part rendered as a div that shows the props it got. */
function stub(name: string) {
  return function RechartsStub(props: StubProps) {
    return createElement(
      "div",
      { "data-chart": name, "data-props": propsText(props) },
      props.children,
    );
  };
}

type PieDatum = { name: string; value: number };
type PieLabel = (input: Record<string, unknown>) => ReactNode;

/** A pie that also renders its label for every slice at fixed geometry. */
function PieStub(props: StubProps) {
  const data = (props.data ?? []) as Array<PieDatum>;
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const label = props.label as PieLabel | undefined;
  const labels = data.map((item, index) =>
    createElement(
      "svg",
      { key: `label-${index}` },
      label?.({
        name: item.name,
        percent: total ? item.value / total : 0,
        cx: 100,
        cy: 100,
        midAngle: index * 47,
        outerRadius: 80,
      }),
    ),
  );
  return createElement(
    "div",
    { "data-chart": "Pie", "data-props": propsText(props) },
    labels,
    props.children,
  );
}

/** Module stand-in for recharts: every chart part the dashboard uses. */
export const rechartsStub = {
  BarChart: stub("BarChart"),
  Bar: stub("Bar"),
  XAxis: stub("XAxis"),
  YAxis: stub("YAxis"),
  CartesianGrid: stub("CartesianGrid"),
  Tooltip: stub("Tooltip"),
  ResponsiveContainer: stub("ResponsiveContainer"),
  PieChart: stub("PieChart"),
  Pie: PieStub,
  Cell: stub("Cell"),
  LineChart: stub("LineChart"),
  Line: stub("Line"),
};
