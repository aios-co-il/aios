import { fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { StoredCopyVariation } from "@/components/marketing/departments/creative/copyVariations";
import { CopyVariationsPanel } from "./CopyVariationsPanel";

/** A variation with overrides. */
function variation(
  overrides: Partial<StoredCopyVariation> = {},
): StoredCopyVariation {
  return {
    id: "v1",
    key: "1",
    label: "וריאציה 1",
    text: "וריאציה 1\nכותרת:\nHello\nגוף\nbody line\n\nCTA:\nBuy\nmore 1\nmore 2\nmore 3\nmore 4",
    approved: false,
    approvedAt: null,
    ...overrides,
  };
}

const VARIATIONS: Array<StoredCopyVariation> = [
  variation(),
  variation({
    id: "v2",
    key: "2",
    label: "Second",
    angle: "fear",
    text: "Headline only",
    headline: "Headline only",
    cta: "Headline only",
    conceptName: "Door",
    approved: true,
    approvedAt: "2026-12-01",
  }),
  variation({
    id: "v3",
    key: "3",
    label: "",
    text: "variation 3\nplain text",
    headline: "H",
    cta: "Call",
  }),
];

test.each([
  ["empty idle", [], false, null],
  ["empty generating", [], true, null],
  ["empty generating concept", [], true, "Door"],
  ["three variations", VARIATIONS, false, null],
])("renders %s", (_name, variations, generating, conceptName) => {
  const view = render(
    <CopyVariationsPanel
      variations={variations}
      generating={generating}
      generatingConceptName={conceptName}
      onToggleApprove={vi.fn()}
      onEdit={vi.fn()}
      onDelete={vi.fn()}
    />,
  );
  expect(view.container.innerHTML).toMatchSnapshot();
});

test("every button calls its handler with the variation id", () => {
  const log: Array<[string, string]> = [];
  const view = render(
    <CopyVariationsPanel
      variations={VARIATIONS}
      onToggleApprove={(id) => log.push(["approve", id])}
      onEdit={(id) => log.push(["edit", id])}
      onDelete={(id) => log.push(["delete", id])}
    />,
  );
  for (const button of view.container.querySelectorAll("button")) {
    fireEvent.click(button);
  }
  expect(log).toMatchSnapshot();
});
