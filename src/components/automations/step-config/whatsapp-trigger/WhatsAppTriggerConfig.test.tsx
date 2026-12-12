/**
 * Characterization test for the WhatsApp message trigger moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, setting changes and every Supabase
 * call (groups, tags and Green API connections of the step's tenant only).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { WhatsAppTriggerConfig } from "./WhatsAppTriggerConfig";

const calls: Array<string> = [];
const world = { rows: 0 };

vi.mock("@/integrations/supabase/client", () => {
  const tables: Record<string, Array<unknown>> = {
    whatsapp_groups: [
      { id: "g-1", group_name: "לקוחות", group_chat_id: "1@g.us" },
      { id: "g-2", group_name: "צוות", group_chat_id: "2@g.us" },
    ],
    chat_tags: [
      { id: "t-1", name: "חם", color: "#f00" },
      { id: "t-2", name: "קר", color: "#00f" },
    ],
    tenant_integrations: [
      {
        id: "i-1",
        settings: { display_name: "ראשי" },
        user_id: "u-1",
        instance_id: "71",
      },
      { id: "i-2", settings: null, user_id: "u-2", instance_id: "72" },
      { id: "i-3", settings: null, user_id: null, instance_id: "73" },
    ],
  };
  function rows(table: string) {
    const all = tables[table] ?? [];
    return world.rows === 0 ? [] : world.rows === 1 ? all.slice(0, 1) : all;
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
              resolve({ data: rows(table), error: null });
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
    fireEvent.change(box, { target: { value: " 9725\n\n 9726 " } });
  }
  for (const box of screen.queryAllByRole("checkbox")) {
    await user.click(box);
  }
  const comboCount = screen.queryAllByRole("combobox").length;
  for (let i = comboCount - 1; i >= 0; i--) {
    await user.click(screen.queryAllByRole("combobox")[i]);
    steps.push(html());
    const options = screen.queryAllByRole("option");
    if (options.length) {
      await user.click(options[options.length - 1]);
    } else {
      await user.keyboard("{Escape}");
    }
  }
  await settle();
  steps.push(html());
}

const configs: Array<Record<string, unknown>> = [
  {},
  { source_filter: "group", group_id: "g-1", keyword: "שלום" },
  { source_filter: "multiple_groups", selected_group_ids: ["g-2"] },
  { source_filter: "all_groups_except", excluded_group_ids: ["g-1"] },
  { source_filter: "tagged_contact", tag_id: "t-2", connection_user_id: "u-2" },
  { source_filter: "specific_phones", allowed_phones: ["972501"] },
  { source_filter: "specific_phones" },
  { source_filter: "multiple_groups" },
  { source_filter: "private", connection_user_id: "" },
];

describe("WhatsAppTriggerConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const rowsCount of [0, 1, 2]) {
      it(`config ${ci}, rows ${rowsCount}`, async () => {
        Object.assign(world, { rows: rowsCount });
        calls.length = 0;
        const changes: Array<string> = [];
        const steps: Array<string> = [];
        render(
          withTestQuery(
            <WhatsAppTriggerConfig
              tenantId={ci === 8 && rowsCount === 2 ? undefined : "tenant-1"}
              configuration={configuration}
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
});
