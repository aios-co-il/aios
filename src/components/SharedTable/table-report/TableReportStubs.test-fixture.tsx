/* eslint-disable @typescript-eslint/no-explicit-any -- stub props */
import { logTrProps } from "./tableReportCases.test-fixture";

/** Logs a child's props and offers its date change as a button. */
export function DatesStub({ name, ...props }: any) {
  logTrProps(name, props);
  const onChange = props.dates?.onChange ?? props.onDatesChange;
  return onChange ? (
    <button onClick={() => onChange({ filter: "yesterday" })}>{name}</button>
  ) : (
    <i>{name}</i>
  );
}
