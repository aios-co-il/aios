import { createHash } from "node:crypto";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it } from "vitest";
import {
  clickEl,
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { stubResizeObserver } from "@/test/stubResizeObserver";
import { pickerCase } from "./makeScenarioPickerCases.test-fixture";
import { MakeScenarioPickerHarness } from "./MakeScenarioPickerHarness.test-fixture";

beforeAll(() => {
  stubRadixPointer();
  stubResizeObserver();
  Element.prototype.scrollIntoView = function scrollIntoView() {};
});

/** Runs one case and returns its shots and onChange log. */
async function runCase(seed: number): Promise<string> {
  const c = pickerCase(seed);
  const log: Array<string> = [];
  const shots: Array<string> = [];
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(<MakeScenarioPickerHarness c={c} log={(id) => log.push(id)} />);
  await settle();
  shots.push(html());
  const input = screen.queryByPlaceholderText(
    "הזן את ה-Scenario ID מ-Make.com",
  );
  if (input && c.typed) {
    await user.type(input, c.typed);
    await settle();
    shots.push(html());
  }
  if (c.open && (await clickEl(user, screen.queryAllByRole("combobox")[0]))) {
    shots.push(html());
    const search = screen.queryByPlaceholderText("חפש לפי שם...");
    if (search && c.typed) {
      await user.type(search, c.typed);
      await settle();
      shots.push(html());
    }
    if (c.pick !== undefined) {
      const options = screen.queryAllByRole("option");
      await clickEl(user, options[Math.min(c.pick, options.length - 1)]);
      shots.push(html());
    }
    if (
      c.reopen &&
      (await clickEl(user, screen.queryAllByRole("combobox")[0]))
    ) {
      shots.push(html());
    }
  }
  cleanup();
  return JSON.stringify({ shots, log });
}

describe("MakeScenarioPicker characterization", () => {
  it("renders and reports the same for 200 seeded cases", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 200; seed++) {
      const out = await runCase(seed);
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 16));
    }
    expect(digests).toMatchSnapshot();
  }, 180000);
});
