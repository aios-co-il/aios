/**
 * Characterization test for the Green API / Manus WhatsApp step moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, setting changes and every Supabase
 * call (connections read only for the step's tenant_id).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { GreenAPIActionConfig } from "./GreenAPIActionConfig";

const calls: Array<string> = [];
const world = { integrations: 0 };

vi.mock("@/components/automations/RecipientsListEditor", async () => {
  const actual = await vi.importActual<
    typeof import("@/components/automations/RecipientsListEditor")
  >("@/components/automations/RecipientsListEditor");
  return {
    migrateLegacyRecipients: actual.migrateLegacyRecipients,
    RecipientsListEditor: ({
      tenantId,
      value,
      onChange,
    }: {
      tenantId: string | undefined;
      value: unknown;
      onChange: (next: Array<{ type: string; phone: string }>) => void;
    }) => (
      <div data-testid="recipients" data-tenant={tenantId ?? ""}>
        {JSON.stringify(value)}
        <button
          type="button"
          onClick={() => onChange([{ type: "manual_phone", phone: "9725" }])}
        >
          recipients
        </button>
      </div>
    ),
  };
});
vi.mock("@/integrations/supabase/client", () => {
  function rows() {
    const all = [
      {
        id: "g-1",
        integration_type: "green_api",
        settings: { instance_name: "ראשי" },
      },
      {
        id: "g-2",
        integration_type: "green_api",
        settings: null,
        display_name: "שני",
      },
      {
        id: "m-1",
        integration_type: "manus_wa",
        settings: { connection_name: "מנוס" },
      },
    ];
    return world.integrations === 0
      ? []
      : world.integrations === 1
        ? all.slice(0, 1)
        : all;
  }
  function chain(table: string) {
    const ops: Array<string> = [];
    const proxy: unknown = new Proxy(
      {},
      {
        get(_obj, prop: string) {
          if (prop === "then") {
            return (resolve: (value: unknown) => void) => {
              calls.push(`${table} ${ops.join(".")}`);
              resolve({ data: rows(), error: null });
            };
          }
          return (...args: Array<unknown>) => {
            ops.push(`${prop}(${JSON.stringify(args)})`);
            return proxy;
          };
        },
      },
    );
    return proxy;
  }
  return { supabase: { from: (table: string) => chain(table) } };
});

beforeAll(() => {
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
});

function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

function settle(ms = 30) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const box of screen.queryAllByRole("textbox")) {
    if (box.tagName === "TEXTAREA") {
      (box as HTMLTextAreaElement).setSelectionRange(2, 2);
      fireEvent.select(box);
    }
    fireEvent.change(box, { target: { value: "ערך" } });
  }
  for (const radio of screen.queryAllByRole("radio")) {
    await user.click(radio);
  }
  const comboCount = screen.queryAllByRole("combobox").length;
  for (let i = 0; i < comboCount; i++) {
    await user.click(screen.queryAllByRole("combobox")[i]);
    steps.push(html());
    const options = screen.queryAllByRole("option");
    if (options.length) {
      await user.click(options[options.length - 1]);
    } else {
      await user.keyboard("{Escape}");
    }
  }
  for (const button of screen.queryAllByRole("button")) {
    await user.click(button);
  }
  await settle();
  steps.push(html());
}

const fields = [
  { key: "contact_name", label: "שם" },
  { key: "phone", label: "טלפון" },
  { key: "fb_city", label: "עיר" },
];
const configs: Array<Record<string, unknown>> = [
  {},
  {
    message_template: "שלום {{contact_name}}",
    green_api_integration_id: "g-1",
    media_type: "link",
    media_url: "https://x.co",
  },
  {
    green_api_mode: "external",
    external_instance_id: "7103",
    external_api_token: "abc",
    media_type: "file",
    media_filename: "a.mp4",
    phone_mode: "manual",
    manual_phone: "9725",
  },
  {
    wa_provider: "manus_wa",
    green_api_integration_id: "gone",
    phone_field: "phone",
    group_id_field: "g",
    manual_group_id: "1@g.us",
    recipients: [],
  },
];
const filters = [undefined, "manus_wa", "green_api"] as const;

describe("GreenAPIActionConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const integrations of [0, 1, 2]) {
      for (const filter of filters) {
        it(`config ${ci}, integrations ${integrations}, filter ${filter}`, async () => {
          Object.assign(world, { integrations });
          calls.length = 0;
          const changes: Array<string> = [];
          const steps: Array<string> = [];
          render(
            withTestQuery(
              <GreenAPIActionConfig
                tenantId={
                  ci === 2 && integrations === 2 ? undefined : "tenant-1"
                }
                configuration={configuration}
                availableFields={ci % 2 ? fields : []}
                onConfigChange={(key, value) =>
                  changes.push(`${key}=${JSON.stringify(value)}`)
                }
                providerFilter={filter}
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
  }
});
