import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { html, settle } from "./edit-client/editClientUi.test-fixture";
import { waPickerCase } from "./wa-provider/waPickerCases.test-fixture";
import { WaPickerHarness } from "./wa-provider/WaPickerHarness.test-fixture";

stubRadixPointer();

/** Clicks seeded radios, the select and its options; hashes every shot. */
async function digestOf(seed: number): Promise<string> {
  const c = waPickerCase(seed);
  const log: Array<string> = [];
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  const { rerender } = render(
    <WaPickerHarness integrations={c.list} initial={c.value} log={log} />,
  );
  await settle();
  const shots = [html()];
  for (const [i, pick] of c.clicks.entries()) {
    if (i === 3 && c.later) {
      rerender(
        <WaPickerHarness integrations={c.later} initial={c.value} log={log} />,
      );
      await settle();
      shots.push("rerender", html());
      continue;
    }
    const all = [
      ...document.querySelectorAll(
        "[role=radio], [role=combobox], [role=option]",
      ),
    ].filter((el) => !(el as HTMLButtonElement).disabled);
    if (all.length === 0) {
      break;
    }
    const el = all[Math.floor(pick * all.length)];
    shots.push("click " + el.textContent);
    await user.click(el);
    await settle();
    shots.push(html());
  }
  cleanup();
  const state = JSON.stringify({ shots, log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("WaProviderConnectionPicker characterization", () => {
  it("picks the same connections for 200 seeded pickers", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 400_000);
});
