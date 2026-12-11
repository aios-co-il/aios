/**
 * Characterization test for the step-config components moved out of
 * StepConfigPanel.tsx. Generated on the old inline components first, then run
 * unchanged against the moved ones: same markup, setting changes and DB calls.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CreateAgentDialog } from "./create-agent/CreateAgentDialog";
import { CreateTaskActionConfig } from "./create-task/CreateTaskActionConfig";

const calls: Array<string> = [];

vi.mock("@/integrations/supabase/client", () => {
  const rows: Record<string, unknown> = {
    agencies: [
      { id: "ag1", name: "סוכנות א" },
      { id: "ag2", name: "סוכנות ב" },
    ],
    campaigners: [{ id: "c1", full_name: "קמפיינר" }],
  };
  function chain(table: string) {
    const target = {
      then(resolve: (value: unknown) => void) {
        calls.push(`${table}.await`);
        resolve({ data: rows[table] ?? null, error: null });
      },
    };
    const proxy: unknown = new Proxy(target, {
      get(obj, prop: string) {
        if (prop === "then") {
          return obj.then;
        }
        return (...args: Array<unknown>) => {
          calls.push(`${table}.${prop}(${JSON.stringify(args)})`);
          if (prop === "single") {
            return Promise.resolve({ data: { id: "agent-new" }, error: null });
          }
          return proxy;
        };
      },
    });
    return proxy;
  }
  return {
    supabase: {
      from: (table: string) => {
        calls.push(`from(${table})`);
        return chain(table);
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
});

function html() {
  return document.body.innerHTML
    .replace(/radix-:r[0-9a-z]+:/g, "radix-id")
    .replace(/:r[0-9a-z]+:/g, ":rid:");
}

function settle(ms = 20) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Types, picks every select's last option, then presses every button. */
async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  const boxes = screen.queryAllByRole("textbox");
  for (const box of boxes) {
    await user.click(box);
    fireEvent.change(box, { target: { value: "ערך {{x}}" } });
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
  const buttonCount = screen.queryAllByRole("button").length;
  for (let i = 0; i < buttonCount; i++) {
    const button = screen.queryAllByRole("button")[i];
    if (!button) {
      break;
    }
    await user.click(button);
    await settle();
    steps.push(html());
  }
}

async function record(element: ReactElement) {
  calls.length = 0;
  const steps: Array<string> = [];
  render(withTestQuery(element));
  await settle(30);
  steps.push(html());
  await exercise(steps);
  const out = JSON.stringify({ steps, calls });
  cleanup();
  return createHash("sha256").update(out).digest("hex");
}

const fieldSets = [
  [],
  [
    { key: "contact_name", label: "שם" },
    { key: "phone", label: "טלפון" },
    { key: "fb_q1", label: "שאלה" },
  ],
];
const taskConfigs = [
  {},
  {
    task_title_template: "ליד {{contact_name}}",
    task_notes_template: "הערה",
    task_priority: 3,
    task_due_days: 2,
    default_agency_id: "ag1",
    default_campaigner_id: "c1",
  },
];

describe("CreateTaskActionConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of taskConfigs.entries()) {
    for (const [fi, availableFields] of fieldSets.entries()) {
      for (const tenantId of ["tenant-1", undefined]) {
        it(`config ${ci}, fields ${fi}, tenant ${tenantId ?? "none"}`, async () => {
          const changes: Array<string> = [];
          const hash = await record(
            <CreateTaskActionConfig
              tenantId={tenantId}
              configuration={configuration}
              availableFields={availableFields}
              onConfigChange={(key, value) =>
                changes.push(`${key}=${JSON.stringify(value)}`)
              }
            />,
          );
          expect({ hash, changes }).toMatchSnapshot();
        });
      }
    }
  }
});

describe("CreateAgentDialog (moved from StepConfigPanel)", () => {
  for (const tenantId of ["tenant-1", undefined]) {
    it(`tenant ${tenantId ?? "none"}`, async () => {
      const events: Array<string> = [];
      const hash = await record(
        <CreateAgentDialog
          open
          tenantId={tenantId}
          onClose={() => events.push("close")}
          onCreated={(id) => events.push(`created ${id}`)}
        />,
      );
      expect({ hash, events }).toMatchSnapshot();
    });
  }
});
