/**
 * Characterization of StatusStageSelect and StatusStageMultiSelect: every
 * scope, catalog and stored value is rendered closed and open, options are
 * picked, and the markup, queries and onChange calls fold into one digest.
 * Pinned on the code before the split.
 */
import {
  LEAD_STATUSES,
  PIPELINE_STAGES,
  catalogState,
  fakeCatalogClient,
} from "./statusStage.test-fixture";
import { createHash } from "node:crypto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { StatusStageMultiSelect } from "./StatusStageMultiSelect";
import { StatusStageSelect } from "./StatusStageSelect";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: fakeCatalogClient,
}));

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

const SCOPES = ["lead", "task", "client", "onboarding"] as const;
const VALUES = [
  undefined,
  "",
  "any",
  "new",
  "won",
  "active",
  "proposal",
  "response_status:new",
  "pipeline_stage:new",
  "task_status:done",
  "client_status:paused",
  "onboarding_status:campaign_live",
  "bogus:x",
];
const MULTI_SCOPES = [
  ["lead"],
  ["task", "client"],
  ["onboarding", "lead", "lead"],
  ["client", "task", "onboarding", "lead"],
] as Array<Array<(typeof SCOPES)[number]>>;
const MULTI_VALUES = [
  [],
  ["any"],
  ["new"],
  ["response_status:new", "pipeline_stage:meeting"],
  ["active", "task_status:open", "client_status:active", "x"],
];

const html = (el: Element) =>
  el.innerHTML
    .replace(/radix-(«|:)r\w+(»|:)/g, "radix-id")
    .replace(/(«|:)r\w+(»|:)/g, "rid");

async function mount(ui: React.ReactElement) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
  for (let tick = 0; tick < 5; tick++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  return view;
}

function setCatalog(i: number) {
  catalogState.mode = (
    [
      "ok",
      "ok",
      "slow-statuses",
      "pending",
      "error",
      "ok",
      "slow-stages",
    ] as const
  )[i % 7];
  catalogState.statuses = LEAD_STATUSES[i % 3];
  catalogState.stages = PIPELINE_STAGES[(i + 1) % 3];
}

describe("StatusStageSelect characterization", () => {
  it("renders, opens and picks across scopes, catalogs and values", async () => {
    const rows: Array<string> = [];
    let i = 0;
    for (const scope of SCOPES) {
      for (const tenantId of [null, "t-1"]) {
        for (const value of VALUES) {
          for (const includeAny of [false, true]) {
            setCatalog(i++);
            catalogState.log = [];
            const onChange = vi.fn();
            const { container } = await mount(
              <StatusStageSelect
                tenantId={tenantId}
                scope={scope}
                value={value}
                onChange={onChange}
                includeAny={includeAny}
                {...(i % 4 === 0
                  ? {
                      anyLabel: "הכל",
                      placeholder: "בחר",
                      triggerClassName: "w-1",
                    }
                  : {})}
              />,
            );
            const closed = html(container);
            fireEvent.keyDown(screen.getByRole("combobox"), {
              key: "ArrowDown",
            });
            const open = html(document.body);
            const items = screen.queryAllByRole("option");
            const pick = items[i % Math.max(items.length, 1)];
            if (pick && pick.getAttribute("aria-disabled") !== "true") {
              fireEvent.click(pick);
            }
            rows.push(
              JSON.stringify([
                scope,
                tenantId,
                value,
                includeAny,
                closed,
                open,
                catalogState.log,
                onChange.mock.calls,
              ]),
            );
            cleanup();
          }
        }
      }
    }
    for (const mode of [
      "slow-statuses",
      "slow-stages",
      "pending",
      "ok",
    ] as const) {
      catalogState.mode = mode;
      catalogState.statuses = LEAD_STATUSES[1];
      catalogState.stages = PIPELINE_STAGES[1];
      const { container } = await mount(
        <StatusStageSelect tenantId="t-1" scope="lead" onChange={() => {}} />,
      );
      rows.push(JSON.stringify([mode, html(container)]));
      cleanup();
    }
    for (const scopes of MULTI_SCOPES) {
      for (const tenantId of [null, "t-1"]) {
        for (const value of MULTI_VALUES) {
          setCatalog(i++);
          catalogState.log = [];
          const onChange = vi.fn();
          const { container } = await mount(
            <StatusStageMultiSelect
              tenantId={tenantId}
              scopes={scopes}
              value={value}
              onChange={onChange}
            />,
          );
          const closed = html(container);
          fireEvent.click(within(container).getByRole("button"));
          const open = html(document.body);
          for (const box of screen.queryAllByRole("checkbox")) {
            fireEvent.click(box);
          }
          const reset = screen.queryAllByText("כל שינוי", {
            selector: "button",
          });
          if (reset.length) {
            fireEvent.click(reset[0]);
          }
          rows.push(
            JSON.stringify([
              scopes,
              tenantId,
              value,
              closed,
              open,
              catalogState.log,
              onChange.mock.calls,
            ]),
          );
          cleanup();
        }
      }
    }
    const digest = createHash("sha256").update(rows.join("\n")).digest("hex");
    expect(rows.length).toBe(252);
    expect(digest).toBe(
      "869fba8af6c7e1c79f101e3d138af773ddf7df709d2165433105f46736b2c382",
    );
  }, 120_000);
});
