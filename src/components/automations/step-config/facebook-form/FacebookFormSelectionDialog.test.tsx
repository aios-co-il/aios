/**
 * Characterization test for the Facebook lead form picker moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, saves and closes, and every
 * Supabase call (the tenant's Facebook connections, then get-facebook-forms).
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { FacebookFormSelectionDialog } from "./FacebookFormSelectionDialog";

const calls: Array<string> = [];
const world = { integrations: 0, pages: 0, forms: 0 };

vi.mock("@/integrations/supabase/client", () => {
  const integrations = [
    {
      id: "fb-1",
      integration_type: "facebook_lead_ads",
      settings: { connection_name: "דף ראשי" },
      api_key: "tok-1",
    },
    {
      id: "fb-2",
      integration_type: "facebook_lead_ads",
      settings: null,
      api_key: null,
    },
  ];
  const pageNames = [
    "בית קפה",
    "Bakery",
    "חנות",
    "Shop Two",
    "מאפייה",
    "Studio",
    "גלריה",
  ];
  function chain(table: string) {
    const ops: Array<string> = [];
    const proxy: unknown = new Proxy(
      {},
      {
        get(_obj, prop: string) {
          if (prop === "then") {
            return (resolve: (value: unknown) => void) => {
              calls.push(`${table} ${ops.join(".")}`);
              resolve({
                data: integrations.slice(0, world.integrations),
                error: null,
              });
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
  async function invoke(
    name: string,
    options: { body: Record<string, unknown> },
  ) {
    calls.push(`invoke ${name} ${JSON.stringify(options)}`);
    if (world.pages === 3) {
      return { data: { error: "denied" }, error: null };
    }
    if (options.body.page_id) {
      const forms = [
        {
          id: "f-1",
          name: "טופס הרשמה",
          status: "ACTIVE",
          fields: [{ key: "city", label: "עיר" }],
        },
        { id: "f-2", name: "Promo", status: "ACTIVE" },
      ];
      return { data: { forms: forms.slice(0, world.forms) }, error: null };
    }
    const count = [0, 3, 7][world.pages];
    const pages = pageNames.slice(0, count).map((pageName, i) => ({
      id: `p-${i + 1}`,
      name: pageName,
      access_token: i % 2 ? `pt-${i + 1}` : undefined,
    }));
    return { data: { pages }, error: null };
  }
  return {
    supabase: { from: (table: string) => chain(table), functions: { invoke } },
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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Waits out the fake queries: a fixed pause, then until no step shows its
// spinner and the DOM stays the same across two checks. A step's query only
// starts after the previous one renders, so a slow CI runner can show no
// spinner for a moment between two loads.
async function settle(ms = 30) {
  await sleep(ms);
  let last = "";
  let stable = 0;
  for (let waited = 0; waited < 3000 && stable < 2; waited += 10) {
    const now = document.body.innerHTML;
    const idle = !document.querySelector(".animate-spin");
    stable = idle && now === last ? stable + 1 : 0;
    last = now;
    await sleep(10);
  }
}

async function pickLast(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
) {
  const combo = screen.queryAllByRole("combobox")[index];
  if (!combo) {
    return;
  }
  await user.click(combo);
  const options = screen.queryAllByRole("option");
  if (options.length) {
    await user.click(options[options.length - 1]);
  } else {
    await user.keyboard("{Escape}");
  }
  await settle();
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  await pickLast(user, 0);
  steps.push(html());
  const search = screen.queryByPlaceholderText("חפש עמוד לפי שם...");
  if (search) {
    fireEvent.change(search, { target: { value: " B " } });
    steps.push(html());
    fireEvent.change(search, { target: { value: "zzz" } });
    steps.push(html());
    fireEvent.change(search, { target: { value: "" } });
  }
  const pages = screen.queryAllByRole("button", {
    name: /בית קפה|Bakery|חנות/,
  });
  if (pages.length) {
    await user.click(pages[pages.length - 1]);
    await settle();
  }
  steps.push(html());
  await pickLast(user, 1);
  steps.push(html());
  for (const name of ["אישור", "ביטול"]) {
    const button = screen.queryByRole("button", { name });
    if (button) {
      await user.click(button);
    }
  }
}

const configs: Array<Record<string, unknown>> = [
  {},
  {
    facebook_integration_id: "fb-1",
    facebook_page_id: "p-2",
    facebook_form_id: "f-1",
  },
  { facebook_integration_id: "gone", facebook_page_id: "p-9" },
];

describe("FacebookFormSelectionDialog (moved from StepConfigPanel)", () => {
  for (const [ci, configuration] of configs.entries()) {
    for (const integrations of [0, 1, 2]) {
      for (const [pages, forms] of [
        [1, 2],
        [2, 1],
        [0, 0],
        [3, 0],
      ]) {
        it(`config ${ci}, integrations ${integrations}, pages ${pages}, forms ${forms}`, async () => {
          Object.assign(world, { integrations, pages, forms });
          calls.length = 0;
          const events: Array<string> = [];
          const steps: Array<string> = [];
          render(
            withTestQuery(
              <FacebookFormSelectionDialog
                open
                onClose={() => events.push("close")}
                tenantId={ci === 2 && pages === 3 ? undefined : "tenant-1"}
                configuration={configuration}
                onSave={(selected) =>
                  events.push(`save ${JSON.stringify(selected)}`)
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
          expect({ hash, events, calls: [...calls] }).toMatchSnapshot();
        });
      }
    }
  }
});
