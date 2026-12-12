import { useState } from "react";
import { MakeScenarioPicker } from "./MakeScenarioPicker";
import type { PickerCase } from "./makeScenarioPickerCases.test-fixture";

/** Renders the picker with the id kept in state, as the form keeps it. */
export function MakeScenarioPickerHarness({
  c,
  log,
}: {
  c: PickerCase;
  log: (id: string) => void;
}) {
  const [id, setId] = useState(c.scenarioId);
  return (
    <MakeScenarioPicker
      scenarioId={id}
      onChange={(next) => {
        log(next);
        setId(next);
      }}
      scenarios={c.scenarios}
      loading={c.loading}
    />
  );
}
