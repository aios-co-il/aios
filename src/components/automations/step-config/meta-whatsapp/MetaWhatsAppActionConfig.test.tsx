/**
 * Characterization test for the Meta WhatsApp step moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, setting changes and every Supabase
 * call (own connections by tenant_id, shared ones via integration_tenant_access).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { MetaWhatsAppActionConfig } from "./MetaWhatsAppActionConfig";

const calls: Array<string> = [];
const world = { integrations: 0, templates: 0 };

vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/t/org${path}` }),
}));
vi.mock("@/integrations/supabase/client", () => {
  function rowsFor(table: string, ops: Array<string>) {
    if (table === "integration_tenant_access") {
      return world.integrations === 2 ? [{ integration_id: "shared-1" }] : [];
    }
    if (ops.some((op) => op.startsWith("in("))) {
      return [{ id: "shared-1", display_name: "משותף", settings: null }];
    }
    if (world.integrations === 0) {
      return [];
    }
    return [
      {
        id: "own-1",
        display_name: "שלנו",
        settings: { display_phone_number: "+972 50" },
      },
    ];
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
              resolve({ data: rowsFor(table, ops), error: null });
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
  return {
    supabase: {
      from: (table: string) => chain(table),
      functions: {
        invoke: async (name: string, options: unknown) => {
          calls.push(`invoke ${name} ${JSON.stringify(options)}`);
          if (world.templates === 1) {
            return { data: { error: "bad" }, error: null };
          }
          const rows = [
            { name: "welcome", language: "he", status: "APPROVED" },
            { name: "promo", status: "approved" },
            { name: "draft", language: "en", status: "PENDING" },
          ];
          return {
            data: world.templates === 2 ? { data: rows } : { templates: rows },
            error: null,
          };
        },
      },
    },
  };
});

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

function settle(ms = 30) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const box of screen.queryAllByRole("textbox")) {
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
];
const configs = [
  {},
  {
    send_mode: "template",
    template_name: "welcome",
    template_variables: ["{{contact_name}}", ""],
  },
  {
    send_mode: "template",
    meta_whatsapp_integration_id: "own-1",
    phone_mode: "manual",
    manual_phone: "9725",
  },
  {
    meta_whatsapp_integration_id: "gone",
    message_template: "שלום",
    phone_field: "phone",
  },
];

describe("MetaWhatsAppActionConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const integrations of [0, 1, 2]) {
      for (const templates of [0, 1, 2]) {
        it(`config ${ci}, integrations ${integrations}, templates ${templates}`, async () => {
          Object.assign(world, { integrations, templates });
          calls.length = 0;
          const changes: Array<string> = [];
          const steps: Array<string> = [];
          render(
            withTestQuery(
              <MetaWhatsAppActionConfig
                tenantId={ci === 3 && templates === 2 ? undefined : "tenant-1"}
                configuration={configuration}
                availableFields={ci % 2 ? fields : []}
                onConfigChange={(key, value) =>
                  changes.push(`${key}=${JSON.stringify(value)}`)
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
  }
});
