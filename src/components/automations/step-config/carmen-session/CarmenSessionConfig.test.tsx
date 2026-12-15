/**
 * Characterization test for the Carmen session trigger moved out of
 * StepConfigPanel.tsx. Generated on the old inline component first, then run
 * unchanged against the moved one: markup, setting changes and every Supabase
 * call (agents, groups and WhatsApp connections of the step's tenant, plus
 * connections other tenants shared with it).
 */
import { createHash } from "node:crypto";
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CarmenSessionConfig } from "./CarmenSessionConfig";
import { calls, world } from "./carmenSessionWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./carmenSessionWorld.test-fixture")).fakeSupabase,
}));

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

function Harness(props: {
  tenantId: string | undefined;
  initial: Record<string, unknown>;
  changes: Array<string>;
}) {
  const [configuration, setConfiguration] = useState(props.initial);
  return (
    <CarmenSessionConfig
      tenantId={props.tenantId}
      configuration={configuration}
      onConfigChange={(key, value) => {
        props.changes.push(`${key}=${JSON.stringify(value)}`);
        setConfiguration((current) => ({ ...current, [key]: value }));
      }}
    />
  );
}

async function phoneFlow(steps: Array<string>) {
  const user = userEvent.setup();
  const phone = document.getElementById("carmen-phone-input");
  if (!phone) {
    return;
  }
  fireEvent.change(phone, { target: { value: " 97250 " } });
  fireEvent.keyDown(phone, { key: "Enter" });
  fireEvent.change(phone, { target: { value: "97250" } });
  await user.click(screen.getByText("הוסף"));
  fireEvent.change(phone, { target: { value: "  " } });
  fireEvent.keyDown(phone, { key: "Enter" });
  fireEvent.change(phone, { target: { value: "97251" } });
  await user.click(screen.getByText("הוסף"));
  steps.push(html());
  const remove = screen.queryAllByLabelText("הסר מספר");
  if (remove.length) {
    await user.click(remove[0]);
  }
  steps.push(html());
}

async function groupFlow(steps: Array<string>) {
  const user = userEvent.setup();
  const trigger = screen.queryByText(/בחר קבוצות\.\.\.|קבוצות נבחרו/);
  if (!trigger) {
    return;
  }
  await user.click(trigger);
  await settle();
  steps.push(html());
  const dialog = document.querySelector("[role=dialog]");
  for (const box of Array.from(
    dialog?.querySelectorAll("[role=checkbox]") ?? [],
  )) {
    await user.click(box as HTMLElement);
  }
  steps.push(html());
  const search = screen.getByPlaceholderText("חיפוש קבוצה לפי שם...");
  for (const value of [" ALP ", "zzz", ""]) {
    fireEvent.change(search, { target: { value } });
    steps.push(html());
  }
  await user.keyboard("{Escape}");
  const remove = screen.queryAllByLabelText("הסר");
  if (remove.length) {
    await user.click(remove[remove.length - 1]);
  }
  steps.push(html());
}

async function exercise(steps: Array<string>) {
  const user = userEvent.setup();
  for (const box of screen.queryAllByRole("textbox")) {
    if (box.id !== "carmen-phone-input") {
      fireEvent.change(box, { target: { value: " כרמן , ,לילו " } });
    }
  }
  for (const value of ["15", ""]) {
    for (const box of screen.queryAllByRole("spinbutton")) {
      fireEvent.change(box, { target: { value } });
    }
  }
  steps.push(html());
  await phoneFlow(steps);
  await groupFlow(steps);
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
  await phoneFlow(steps);
}

const configs: Array<Record<string, unknown>> = [
  {},
  {
    agent_id: "a-2",
    trigger_keywords: ["כרמן", "קרמן"],
    carmen_instructions: "קצר",
    end_keyword: "די",
    session_timeout_minutes: 0,
  },
  {
    trigger_keyword: "היי",
    carmen_scope_mode: "specific_group",
    carmen_allowed_group_ids: ["1@g.us", "g-2", "ghost"],
  },
  { carmen_scope_mode: "specific_group", carmen_allowed_group_id: "3@g.us" },
  { carmen_scope_mode: "specific_group", carmen_allowed_group_ids: [] },
  {
    carmen_scope_mode: "specific_phone",
    carmen_allowed_phones: ["972501", "972502"],
  },
  { carmen_scope_mode: "specific_phone", trigger_keywords: [] },
  {
    carmen_scope_mode: "private_only",
    carmen_open_member_groups: true,
    carmen_integration_id: "i-meta",
  },
  { carmen_connection_user_id: "u-1" },
  { carmen_connection_user_id: "u-1", carmen_integration_id: "s-1" },
];

const worlds = [
  { rows: 0, shared: true, fail: "" },
  { rows: 1, shared: true, fail: "" },
  { rows: 2, shared: true, fail: "" },
  { rows: 2, shared: false, fail: "" },
];

async function run(
  tenantId: string | undefined,
  initial: Record<string, unknown>,
) {
  calls.length = 0;
  const changes: Array<string> = [];
  const steps: Array<string> = [];
  render(
    withTestQuery(
      <Harness tenantId={tenantId} initial={initial} changes={changes} />,
    ),
  );
  await settle();
  steps.push(html());
  await exercise(steps);
  cleanup();
  const hash = createHash("sha256").update(JSON.stringify(steps)).digest("hex");
  return { hash, changes, calls: [...calls] };
}

describe("CarmenSessionConfig (moved from StepConfigPanel)", () => {
  for (const [wi, w] of worlds.entries()) {
    for (const [ci, configuration] of configs.entries()) {
      it(`world ${wi}, config ${ci}`, async () => {
        Object.assign(world, w);
        expect(await run("tenant-1", configuration)).toMatchSnapshot();
      });
    }
  }
  for (const fail of [
    "tenant_integrations",
    "integration_tenant_access",
    "tenants",
    "whatsapp_groups",
  ]) {
    it(`fails on ${fail}`, async () => {
      Object.assign(world, { rows: 2, shared: true, fail });
      expect(await run("tenant-1", configs[2])).toMatchSnapshot();
    });
  }
  it("no tenant", async () => {
    Object.assign(world, { rows: 2, shared: true, fail: "" });
    expect(await run(undefined, configs[2])).toMatchSnapshot();
  });
});
