/**
 * Characterization test for the AI agent step moved out of StepConfigPanel.tsx.
 * Generated on the old inline component first, then run unchanged against the
 * moved one: markup, setting changes, toasts and every Supabase call (agents
 * of the step's tenant, global skins plus that tenant's own).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AgentStepConfig } from "./AgentStepConfig";

const calls: Array<string> = [];
const world = { agents: 0, skins: 0 };

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({
    toast: (t: unknown) => calls.push(`toast ${JSON.stringify(t)}`),
  }),
}));
vi.mock(
  "@/components/automations/step-config/create-agent/CreateAgentDialog",
  () => ({
    CreateAgentDialog: ({
      open,
      tenantId,
      onClose,
      onCreated,
    }: {
      open: boolean;
      tenantId: string | undefined;
      onClose: () => void;
      onCreated: (agentId: string) => void;
    }) =>
      open ? (
        <div data-testid="create-agent" data-tenant={tenantId ?? ""}>
          <button type="button" onClick={() => onCreated("agent-new")}>
            created
          </button>
          <button type="button" onClick={onClose}>
            close
          </button>
        </div>
      ) : null,
  }),
);
vi.mock("@/integrations/supabase/client", () => {
  const agents = [
    {
      id: "a-1",
      name: "פורמטר",
      engine: "openai/gpt-5",
      personality:
        "סבלני ומדויק מאוד, עונה תמיד בקצרה ובעברית תקנית בלבד ".repeat(2),
      talent: "טלפונים",
    },
    { id: "a-2", name: "מסכם", engine: "custom/engine" },
  ];
  const skins = [
    { slug: "seo", name: "קידום", scope: "global" },
    { slug: "seo", name: "קידום שלנו", scope: "tenant" },
    { slug: "campaigner", name: "קמפיינר", scope: "global" },
    { slug: null, name: "ללא", scope: "global" },
  ];
  function rows(table: string) {
    if (table === "ai_agents") {
      return { data: world.agents ? agents : [], error: null };
    }
    if (world.skins === 2) {
      return { data: null, error: { message: "boom" } };
    }
    return { data: world.skins ? skins : [], error: null };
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
              resolve(rows(table));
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

async function clickAll(user: ReturnType<typeof userEvent.setup>) {
  const count = screen.queryAllByRole("button").length;
  for (let i = 0; i < count; i++) {
    const button = screen.queryAllByRole("button")[i];
    if (button) {
      await user.click(button);
    }
  }
}

async function applyTemplates(user: ReturnType<typeof userEvent.setup>) {
  for (let i = 0; i < 10; i++) {
    const toggle = screen.queryByRole("button", { name: /תבניות מוכנות/ });
    if (!toggle) {
      return;
    }
    await user.click(toggle);
    const template = toggle.parentElement?.querySelectorAll(".grid button")[i];
    if (!template) {
      return;
    }
    await user.click(template);
  }
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const box of screen.queryAllByRole("textbox")) {
    fireEvent.change(box, { target: { value: "ערך" } });
    (box as HTMLTextAreaElement).setSelectionRange(1, 1);
  }
  await applyTemplates(user);
  steps.push(html());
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
  await clickAll(user);
  await settle();
  steps.push(html());
  await clickAll(user);
  await settle();
  steps.push(html());
}

const fields = [
  { key: "contact_name", label: "שם" },
  { key: "fb_city", label: "עיר" },
];
const configs: Array<Record<string, unknown>> = [
  {},
  {
    agent_id: "a-1",
    skin_slugs: ["seo"],
    step_instruction: "שלום",
    output_format: "json",
  },
  { agent_id: "a-2", output_format: "single_value" },
  { agent_id: "a-1", output_format: "single_reply", skin_slugs: "seo" },
  { agent_id: "a-2", output_format: "text", step_instruction: "x" },
];

describe("AgentStepConfig (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const agents of [0, 1]) {
      for (const skins of [0, 1, 2]) {
        it(`config ${ci}, agents ${agents}, skins ${skins}`, async () => {
          Object.assign(world, { agents, skins });
          calls.length = 0;
          const changes: Array<string> = [];
          const steps: Array<string> = [];
          render(
            withTestQuery(
              <AgentStepConfig
                tenantId={ci === 4 && skins === 1 ? undefined : "tenant-1"}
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
