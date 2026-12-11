/**
 * Characterization test for the ManyChat step moved out of StepConfigPanel.tsx.
 * Generated on the old inline component first, then run unchanged against the
 * moved one: same markup, setting changes, links and get-manychat-tags calls.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ManyChatWhatsAppActionConfig } from "./ManyChatWhatsAppActionConfig";

const calls: Array<string> = [];
let tagMode = 0;

vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/org${path}` }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: async (name: string, options: unknown) => {
        calls.push(`invoke ${name} ${JSON.stringify(options)}`);
        if (tagMode === 1) {
          return { data: null, error: new Error("boom") };
        }
        if (tagMode === 2) {
          return { data: { tags: "nope" }, error: null };
        }
        return {
          data: {
            tags: [
              { id: 93553458, name: "aios_lead_alert" },
              { id: 7, name: "other" },
            ],
          },
          error: null,
        };
      },
    },
  },
}));

beforeAll(() => {
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
  window.open = ((url: string) => {
    calls.push(`open ${url}`);
    return null;
  }) as typeof window.open;
});

function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

function settle(ms = 20) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Types, clicks every radio, picks every select's last option, presses every button. */
async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const box of screen.queryAllByRole("textbox")) {
    fireEvent.change(box, { target: { value: "הערה" } });
  }
  for (const radio of screen.queryAllByRole("radio")) {
    await user.click(radio);
    steps.push(html());
  }
  const comboCount = screen.queryAllByRole("combobox").length;
  for (let i = 0; i < comboCount; i++) {
    await user.click(screen.queryAllByRole("combobox")[i]);
    const options = screen.queryAllByRole("option");
    if (options.length) {
      await user.click(options[options.length - 1]);
    } else {
      await user.keyboard("{Escape}");
    }
    steps.push(html());
  }
  for (const button of screen.queryAllByRole("button")) {
    await user.click(button);
  }
  await settle();
  steps.push(html());
}

const fieldSets = [
  [],
  [
    { key: "phone", label: "טלפון" },
    { key: "client_phone", label: "" },
    { key: "name", label: "שם" },
  ],
];
const configs = [
  {},
  {
    manychat_tag_id: "93553458",
    phone_mode: "field",
    phone_field: "phone",
    custom_fields: [
      { field_id: 1, field_name: "a", value_template: "{{x}}" },
      { field_id: 2, value_template: "y" },
    ],
    message_template: "m",
  },
  { manychat_tag_id: 7, phone_field: "client_phone", custom_fields: "bad" },
  { phone_mode: "contact", custom_fields: [{ field_name: "only" }] },
];

describe("ManyChatWhatsAppActionConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const [fi, availableFields] of fieldSets.entries()) {
      for (const mode of [0, 1, 2]) {
        it(`config ${ci}, fields ${fi}, tags ${mode}`, async () => {
          tagMode = mode;
          calls.length = 0;
          const changes: Array<string> = [];
          const steps: Array<string> = [];
          render(
            withTestQuery(
              <ManyChatWhatsAppActionConfig
                tenantId={ci === 3 ? undefined : "tenant-1"}
                configuration={configuration}
                availableFields={availableFields}
                onConfigChange={(key, value) =>
                  changes.push(`${key}=${JSON.stringify(value)}`)
                }
              />,
            ),
          );
          await settle(30);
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
