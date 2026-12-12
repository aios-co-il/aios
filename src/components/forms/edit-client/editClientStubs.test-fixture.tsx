/* eslint-disable @typescript-eslint/no-explicit-any -- loose fakes */
import { rec } from "./editClientDb.test-fixture";

/** A child component stand-in that shows the props it was given. */
export function StubView({ name, props }: { name: string; props: any }) {
  const shown = Object.fromEntries(
    Object.entries(props).map(([k, v]) => [
      k,
      typeof v === "function" ? "fn" : v,
    ]),
  );
  return <div data-stub={name}>{JSON.stringify(shown)}</div>;
}

/** The campaigner picker stand-in: a button that assigns campaigner c3. */
export function FakePicker(props: any) {
  return (
    <div data-stub="CampaignerAssignmentPicker">
      {JSON.stringify(props.assignedCampaignerIds)}
      <button
        type="button"
        onClick={() =>
          props.onAssign("c3").then(
            () => rec("assign.resolved"),
            (e: Error) => rec("assign.rejected", e.message),
          )
        }
      >
        fake-assign
      </button>
    </div>
  );
}
