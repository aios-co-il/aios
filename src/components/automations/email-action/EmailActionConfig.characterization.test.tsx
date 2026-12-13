/**
 * Characterization of the email step form, pinned on the code before the
 * split: a harness keeps the configuration the way the step panel does, and
 * seeded scenarios play domain picks, sender modes, typing, cursor moves and
 * variable clicks; each row is the markup plus every config change, hashed.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { world } from "./emailActionWorld.test-fixture";
import {
  scenario,
  type Scenario,
  type Step,
} from "./emailActionScenarios.test-fixture";
import { EmailActionConfig } from "../EmailActionConfig";

const SEEDS = 400;
const changes: Array<unknown> = [];
const harness: {
  setFields: (fields: Array<{ key: string; label: string }>) => void;
} = { setFields: () => {} };

function Harness({ sc }: { sc: Scenario }) {
  const [config, setConfig] = useState(sc.config);
  const [fields, setFields] = useState(sc.fields);
  harness.setFields = setFields;
  return (
    <EmailActionConfig
      configuration={config as Record<string, unknown>}
      availableFields={fields}
      tenantId="t1"
      triggerType="lead_created"
      automationId="auto-1"
      onConfigChange={(key, value) => {
        changes.push([key, value]);
        setConfig((prev) => ({ ...(prev || {}), [key]: value }));
      }}
    />
  );
}

function apply(s: Step): void {
  const all = <T extends Element>(sel: string) => [
    ...document.querySelectorAll<T>(sel),
  ];
  if (s.kind === "pick") {
    all<HTMLButtonElement>("button[data-item]")[s.index]?.click();
  } else if (s.kind === "mode") {
    all<HTMLButtonElement>("button")
      .find((b) =>
        (s.custom ? /מותאמת/ : /^ברירת מחדל \(/).test(b.textContent ?? ""),
      )
      ?.click();
  } else if (s.kind === "type") {
    const box = all<HTMLInputElement>("input:not([readonly]), textarea")[
      s.field
    ];
    if (box) {
      fireEvent.change(box, { target: { value: s.text } });
    }
  } else if (s.kind === "cursor") {
    const box = document.querySelector<HTMLInputElement>(
      s.body ? "textarea" : 'input[placeholder^="למשל"]',
    );
    if (box) {
      box.setSelectionRange(
        Math.min(s.at, box.value.length),
        Math.min(s.at, box.value.length),
      );
      fireEvent.select(box);
    }
  } else if (s.kind === "variable") {
    const groups = all<HTMLElement>("div.space-y-2 > div.space-y-2").filter(
      (g) => g.querySelector("button"),
    );
    const group = groups[s.body ? groups.length - 1 : 0];
    const buttons = group?.querySelectorAll("button");
    buttons?.[s.index]?.dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    );
  } else if (s.kind === "recipients") {
    document
      .querySelector<HTMLButtonElement>("button[data-recipients]")
      ?.click();
  } else {
    harness.setFields([
      { key: "fb_new", label: "חדש" },
      { key: "email", label: "מייל" },
    ]);
  }
}

async function play(seed: number): Promise<string> {
  const sc = scenario(seed);
  changes.length = 0;
  world.loading = sc.loading;
  world.domains = sc.domains;
  const view = render(<Harness sc={sc} />);
  const rows: Array<unknown> = [
    [document.body.innerHTML, JSON.stringify(changes)],
  ];
  for (const s of sc.steps) {
    await act(async () => apply(s));
    rows.push([s.kind, document.body.innerHTML, JSON.stringify(changes)]);
  }
  view.unmount();
  return createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

afterEach(cleanup);

describe("EmailActionConfig characterization", () => {
  it("replays the seeded scenarios with the pinned digest", async () => {
    const hashes: Array<string> = [];
    for (let seed = 0; seed < SEEDS; seed++) {
      hashes.push(await play(seed));
    }
    const digest = createHash("sha256").update(hashes.join(",")).digest("hex");
    expect(digest).toBe(
      "636557410098550682e84cf17c3ee227d68e571b55ced8035b8cd7ddd8d13903",
    );
  }, 180_000);
});
