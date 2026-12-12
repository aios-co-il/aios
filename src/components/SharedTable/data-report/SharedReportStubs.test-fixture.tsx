/* eslint-disable @typescript-eslint/no-explicit-any -- stub props */
import { logProps } from "./sharedReportCases.test-fixture";

/** The header: logs its props and exposes its callbacks as buttons. */
export function HeaderStub(props: any) {
  logProps("header", props);
  return (
    <div>
      {props.dates && (
        <button onClick={() => props.dates.onChange({ filter: "yesterday" })}>
          dates
        </button>
      )}
      {props.views && (
        <>
          <button onClick={() => props.views.onChange("continents")}>
            continents
          </button>
          <button onClick={() => props.views.onChange("summary")}>
            summary
          </button>
          <button onClick={() => props.views.onChange("other")}>other</button>
        </>
      )}
      {props.comparison && (
        <button onClick={() => props.comparison.onChange(!props.comparison.on)}>
          compare
        </button>
      )}
    </div>
  );
}

/** The ads summary: logs its props and can change the entity level. */
export function AdsSummaryStub(props: any) {
  logProps("adsSummary", props);
  return (
    <>
      <button onClick={() => props.onLevelChange("adset")}>adset</button>
      <button onClick={() => props.onLevelChange("ad")}>ad</button>
    </>
  );
}

/** Any other child: logs its props under `name`. */
export function NamedStub({ name, ...props }: any) {
  logProps(name, {
    ...props,
    money: props.formatCurrency ? props.formatCurrency(1234.5) : undefined,
  });
  return <i>{name}</i>;
}
