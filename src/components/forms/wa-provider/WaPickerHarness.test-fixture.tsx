/* eslint-disable @typescript-eslint/no-explicit-any -- loose integration rows */
import { useState } from "react";
import { WaProviderConnectionPicker } from "../WaProviderConnectionPicker";

/** The picker over a parent that keeps the chosen connection. */
export function WaPickerHarness({
  integrations,
  initial,
  log,
}: {
  integrations: any;
  initial: string | undefined;
  log: Array<string>;
}) {
  const [value, setValue] = useState(initial);
  return (
    <WaProviderConnectionPicker
      integrations={integrations}
      value={value}
      onChange={(id) => {
        log.push("onChange " + id);
        if (log.length > 300) {
          throw new Error("loop " + log.slice(-6).join("|"));
        }
        setValue(id);
      }}
    />
  );
}
