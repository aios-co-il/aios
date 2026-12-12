/**
 * Characterization test for the lead trigger's source settings moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, setting changes, toasts, copies
 * and every Supabase call (clients and leads of the step's tenant only).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { LeadSourceConfig } from "./LeadSourceConfig";
import { calls, world } from "./leadSourceWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./leadSourceWorld.test-fixture")).fakeSupabase,
}));
vi.mock("@/lib/copyToClipboard", async () => {
  const fixture = await import("./leadSourceWorld.test-fixture");
  return {
    copyToClipboard: async (...args: Array<unknown>) => {
      fixture.calls.push(`copy ${JSON.stringify(args)}`);
    },
  };
});
vi.mock("@/hooks/use-toast", async () => {
  const fixture = await import("./leadSourceWorld.test-fixture");
  return {
    useToast: () => ({
      toast: (t: unknown) => fixture.calls.push(`toast ${JSON.stringify(t)}`),
    }),
  };
});
vi.mock("@/components/automations/FacebookDeliveryModeSection", () => ({
  FacebookDeliveryModeSection: (props: Record<string, unknown>) => (
    <div data-testid="delivery">{JSON.stringify(props)}</div>
  ),
}));
vi.mock(
  "@/components/automations/step-config/facebook-form/FacebookFormSelectionDialog",
  () => ({
    FacebookFormSelectionDialog: (props: {
      open: boolean;
      tenantId: string | undefined;
      onClose: () => void;
      onSave: (selected: Record<string, unknown>) => void;
    }) =>
      props.open ? (
        <div data-testid="fb-dialog" data-tenant={props.tenantId ?? ""}>
          <button
            type="button"
            onClick={() =>
              props.onSave({
                integrationId: "fb-1",
                pageId: "p-1",
                pageName: "דף",
                formId: "f-9",
                formName: "טופס",
              })
            }
          >
            dialog-save
          </button>
        </div>
      ) : null,
  }),
);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T09:30:00Z"));
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterAll(() => {
  vi.useRealTimers();
});

function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

function settle(ms = 30) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type User = ReturnType<typeof userEvent.setup>;

async function clickNamed(user: User, name: RegExp | string) {
  for (const button of screen.queryAllByRole("button", { name })) {
    if (!button.hasAttribute("disabled")) {
      await user.click(button);
    }
  }
  await settle();
}

async function pickOption(user: User, combo: HTMLElement, index = -1) {
  await user.click(combo);
  const options = screen.queryAllByRole("option");
  if (options.length) {
    await user.click(options.at(index) ?? options[0]);
  } else {
    await user.keyboard("{Escape}");
  }
  await settle();
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const range of [0, 1, 2, 3]) {
    const rangeBox = screen
      .queryAllByRole("combobox")
      .find((box) => box.className.includes("h-8"));
    if (!rangeBox) {
      break;
    }
    await clickNamed(user, /משוך לידים/);
    steps.push(html());
    await clickNamed(user, "→");
    await clickNamed(user, /^\{\{/);
    await clickNamed(user, "←");
    await pickOption(user, rangeBox, [3, 0, 1, 2][range]);
  }
  await clickNamed(user, /שדות הטופס למיפוי/);
  steps.push(html());
  await clickNamed(user, /^\{\{fb_/);
  await user.keyboard("{Escape}");
  const date = document.querySelector('input[type="date"]');
  if (date) {
    fireEvent.change(date, { target: { value: "2026-12-01" } });
    fireEvent.change(date, { target: { value: "" } });
  }
  for (const box of screen.queryAllByRole("combobox").reverse()) {
    await pickOption(user, box);
  }
  steps.push(html());
  await clickNamed(user, /החלף טופס|בחר טופס ליד מפייסבוק/);
  await clickNamed(user, "dialog-save");
  steps.push(html());
}

const selection = {
  facebook_integration_id: "fb-1",
  facebook_page_id: "p-1",
  facebook_page_name: "בית קפה",
  facebook_form_id: "f-1",
  facebook_form_name: "הרשמה",
};
const cases: Array<[string, Record<string, unknown>]> = [
  ["any", {}],
  ["facebook_form", {}],
  [
    "facebook_form",
    {
      ...selection,
      facebook_form_fields: [
        { key: "city", label: "עיר" },
        { key: "budget", label: "תקציב" },
      ],
      client_id: "c-1",
      sync_since_date: "2026-11-01",
    },
  ],
  ["facebook_form", { ...selection, facebook_integration_id: undefined }],
  [
    "facebook_form",
    { ...selection, facebook_form_name: "", facebook_form_fields: [] },
  ],
];

describe("LeadSourceConfig (moved from StepConfigPanel)", () => {
  for (const [ci, [leadSource, configuration]] of cases.entries()) {
    for (const [leads, clients, syncFails] of [
      [1, 2, false],
      [0, 0, true],
      [2, 1, false],
    ] as const) {
      it(`case ${ci}, leads ${leads}, clients ${clients}, sync fails ${syncFails}`, async () => {
        Object.assign(world, { leads, clients, syncFails });
        calls.length = 0;
        const changes: Array<string> = [];
        const steps: Array<string> = [];
        render(
          withTestQuery(
            <LeadSourceConfig
              tenantId={ci === 4 && leads === 2 ? undefined : "tenant-1"}
              leadSource={leadSource}
              configuration={configuration}
              onConfigChange={(key, value) =>
                changes.push(`${key}=${JSON.stringify(value)}`)
              }
              onBulkConfigChange={(updates) =>
                changes.push(`bulk ${JSON.stringify(updates)}`)
              }
            />,
          ),
        );
        await settle();
        steps.push(html());
        await exercise(steps);
        cleanup();
        const hash = createHash("sha256")
          .update(JSON.stringify(steps))
          .digest("hex");
        expect({ hash, changes, calls: [...calls] }).toMatchSnapshot();
      });
    }
  }
});
