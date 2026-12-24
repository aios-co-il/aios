/**
 * Characterization of DelayStepConfig: seeded configurations and response
 * status catalogs are rendered, every checkbox is clicked and the delay value
 * is typed, and the markup and onChange calls fold into one digest. Pinned on
 * the single-file component before it was split.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DelayStepConfig } from "../DelayStepConfig";

const DIGEST =
  "97a5dce293d2160d0eb430c6307c066290b9df63aa3b97b112f4e3a066d1957b";

const catalog: {
  activeStatuses: Array<{ status_key: string; label: string }>;
} = { activeStatuses: [] };
vi.mock("@/hooks/useLeadStatuses", () => ({
  useLeadStatuses: () => catalog,
}));

function rng(seed: number): () => number {
  let s = Math.imul(seed + 1, 2654435761) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function pick<T>(r: () => number, items: ReadonlyArray<T>): T {
  return items[Math.floor(r() * items.length)];
}

const STATUSES = [
  [],
  [{ status_key: "not_relevant", label: "לא רלוונטי" }],
  [
    { status_key: "new", label: "חדש" },
    { status_key: "won", label: "נסגר" },
    { status_key: "lost", label: "אבד" },
  ],
];

function configuration(r: () => number) {
  if (r() < 0.1) {
    return undefined;
  }
  return {
    delay_value: pick(r, [undefined, 0, 1, 15]),
    delay_unit: pick(r, [undefined, "", "minutes", "hours", "days"]),
    delay_require_same_status: pick(r, [undefined, true, false]),
    delay_stop_response_statuses: pick(r, [
      undefined,
      [],
      ["won"],
      ["new", "x"],
    ]),
    delay_stop_if_lead_replied: pick(r, [undefined, true, false]),
    delay_skip_shabbat: pick(r, [undefined, true, false]),
  };
}

function html(el: Element) {
  return el.innerHTML
    .replace(/radix-(«|:)r\w+(»|:)/g, "radix-id")
    .replace(/(«|:)r\w+(»|:)/g, "rid");
}

describe("DelayStepConfig", () => {
  it("keeps its markup and onChange calls", () => {
    const lines: Array<string> = [];
    for (let seed = 0; seed < 300; seed++) {
      const r = rng(seed);
      catalog.activeStatuses = pick(r, STATUSES);
      const config = configuration(r);
      const onChange = vi.fn();
      const { container } = render(
        <DelayStepConfig configuration={config} onChange={onChange} />,
      );
      const markup = html(container);
      container
        .querySelectorAll('button[role="checkbox"]')
        .forEach((box) => fireEvent.click(box));
      const input = container.querySelector("input#delay-value");
      if (input) {
        fireEvent.change(input, {
          target: { value: pick(r, ["", "3", "abc", "7.5"]) },
        });
      }
      lines.push(
        JSON.stringify({ config, markup, calls: onChange.mock.calls }),
      );
      cleanup();
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
