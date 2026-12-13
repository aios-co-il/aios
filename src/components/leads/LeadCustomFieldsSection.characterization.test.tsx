/**
 * Characterization test for the lead form's custom fields: seeded field
 * definitions (every type, options, required) and values, with the DOM and
 * every change callback hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LeadCustomFieldDefinition } from "@/lib/leadCustomFields";
import { LeadCustomFieldsSection } from "./LeadCustomFieldsSection";
import {
  pick,
  rng,
} from "@/components/tasks/backlog-panel/backlogWorld.test-fixture";

vi.mock("@/components/ui/select", async () => {
  const s = await import("./custom-fields/customFieldsStubs.test-fixture");
  return {
    Select: s.FakeSelect,
    SelectItem: s.FakeSelectItem,
    SelectTrigger: s.FakePart,
    SelectContent: s.FakePart,
    SelectValue: s.FakeValue,
  };
});

const RUNS = Number(process.env.FIELDS_RUNS ?? 2000);
const DIGEST =
  "2508d217b550a2158db9812f286654b4d95b65b4d243a2bd5d8cca75a3ef48d9";
const TYPES = [
  "text",
  "number",
  "date",
  "email",
  "phone",
  "checkbox",
  "textarea",
  "select",
  "url",
  "",
];
const OPTIONS = [
  null,
  [],
  ["א", "ב"],
  [{ value: "x", label: "X" }, { label: "only" }, { value: " " }, 3],
  "bad",
];

function seededFields(r: () => number): Array<LeadCustomFieldDefinition> {
  return Array.from({ length: Math.floor(r() * 6) }, (_, i) => ({
    id: `f${i}`,
    field_key: `k${i % 4}`,
    field_label: pick(r, ["שם", "Budget", ""]),
    field_type: pick(r, TYPES),
    is_required: r() < 0.4,
    is_visible: true,
    options: pick(r, OPTIONS),
    sort_order: i,
  }));
}

function seededValues(r: () => number): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {};
  for (let i = 0; i < 4; i++) {
    const v = pick(r, [
      undefined,
      "",
      "abc",
      "x",
      "א",
      true,
      false,
      "2026-12-01",
    ]);
    if (v !== undefined) {
      values[`k${i}`] = v;
    }
  }
  return values;
}

function playRun(seed: number): string {
  const r = rng(seed);
  const log: Array<string> = [];
  const { container } = render(
    <LeadCustomFieldsSection
      fields={seededFields(r)}
      values={seededValues(r)}
      onChange={(k, v) => log.push(`change ${k} ${JSON.stringify(v)}`)}
    />,
  );
  const trace: Array<unknown> = [container.innerHTML];
  const controls = Array.from(
    container.querySelectorAll("button, input, textarea"),
  );
  for (const c of controls) {
    if (c instanceof HTMLButtonElement) {
      fireEvent.click(c);
    } else {
      fireEvent.change(c, {
        target: { value: pick(r, ["new", "7", "", "a@b.co"]) },
      });
    }
    trace.push(c.id, log.splice(0));
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("LeadCustomFieldsSection (characterization)", () => {
  it("renders the seeded fields to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.FIELDS_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
