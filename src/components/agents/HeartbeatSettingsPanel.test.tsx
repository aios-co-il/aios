import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { HeartbeatSettingsPanel } from "./HeartbeatSettingsPanel";

type Call = { table: string; op: string; args: Array<unknown> };

const settingsRow = {
  tenant_id: "tenant-1",
  enabled: true,
  interval_hours: 12,
  active_hours_start: 8,
  active_hours_end: 20,
  allowed_actions: ["reminders"],
  campaign_pulse_enabled: true,
  campaign_pulse_deliver_to_campaigners: true,
  campaign_pulse_deliver_to_team_managers: null,
  pulse_alert_rules: { keep: 1 },
};

const logs = [
  {
    id: "log1",
    triggered_at: "2026-12-01T09:30:00Z",
    tasks_reviewed: 4,
    summary: "סיכום ריצה",
    actions_taken: [
      { type: "reminder_sent", task_title: "משימה א" },
      { type: "stale_task_released" },
      { type: "other", task_title: "משימה ג" },
    ],
  },
];

const calls: Array<Call> = [];

/** A PostgREST-like chain for one table that records its calls. */
function chain(table: string): Record<string, unknown> {
  const result =
    table === "heartbeat_logs"
      ? { data: logs, error: null }
      : { data: settingsRow, error: null };
  const target: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) => resolve(result),
  };
  for (const op of [
    "select",
    "eq",
    "neq",
    "order",
    "limit",
    "maybeSingle",
    "upsert",
  ]) {
    target[op] = (...args: Array<unknown>) => {
      calls.push({ table, op, args });
      return target;
    };
  }
  return target;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: (table: string) => chain(table) },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "tenant-1" }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./PulseDeliverySwitches", () => ({
  PulseDeliverySwitches: ({ save }: { save: (p: object) => void }) => (
    <button
      onClick={() => save({ campaign_pulse_deliver_to_team_managers: true })}
    >
      delivery
    </button>
  ),
}));
vi.mock("./PulseAlertRulesButton", () => ({
  PulseAlertRulesButton: ({
    save,
  }: {
    save: (rules: object, onSuccess: () => void) => void;
  }) => <button onClick={() => save({ rules: 2 }, () => {})}>rules</button>,
}));
vi.mock("./CarmenReportRecipients/CarmenReportRecipientsSection", () => ({
  CarmenReportRecipientsSection: () => null,
}));

/** The upsert payloads, without the timestamp. */
function upserts() {
  return calls
    .filter((c) => c.op === "upsert")
    .map((c) => {
      const payload = { ...(c.args[0] as Record<string, unknown>) };
      delete payload.updated_at;
      return payload;
    });
}

const core = {
  tenant_id: "tenant-1",
  enabled: true,
  interval_hours: 12,
  active_hours_start: 8,
  active_hours_end: 20,
  allowed_actions: ["reminders"],
};

/** Render the panel and wait for the stored settings and runs. */
async function renderPanel() {
  render(withTestQuery(<HeartbeatSettingsPanel />));
  await screen.findByText("סיכום ריצה");
  await waitFor(() =>
    expect(screen.getByDisplayValue("20")).toBeInTheDocument(),
  );
}

describe("HeartbeatSettingsPanel", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("reads the tenant's settings and its heartbeat runs only", async () => {
    await renderPanel();

    expect(calls).toContainEqual({
      table: "tenant_heartbeat_settings",
      op: "eq",
      args: ["tenant_id", "tenant-1"],
    });
    expect(calls).toContainEqual({
      table: "heartbeat_logs",
      op: "eq",
      args: ["tenant_id", "tenant-1"],
    });
    expect(calls.find((c) => c.op === "neq")?.args[0]).toBe("run_kind");
    expect(screen.getByText("4 משימות נסקרו")).toBeInTheDocument();
    expect(screen.getByText("משימה א")).toBeInTheDocument();
    expect(screen.getByText("stale_task_released")).toBeInTheDocument();
  });

  it("saves the core fields with each change", async () => {
    const user = userEvent.setup();
    await renderPanel();

    const switches = screen.getAllByRole("switch");
    await user.click(switches[0]);
    await user.click(screen.getByRole("button", { name: /עדכון סטטוס/ }));
    await user.click(screen.getByRole("button", { name: /תזכורות WhatsApp/ }));

    await waitFor(() => expect(upserts()).toHaveLength(3));
    expect(upserts()).toEqual([
      { ...core, enabled: false },
      { ...core, allowed_actions: ["reminders", "status_update"] },
      { ...core, allowed_actions: [] },
    ]);
  });

  it("saves the pulse switch, delivery and alert rules with their fields", async () => {
    const user = userEvent.setup();
    await renderPanel();

    await user.click(screen.getAllByRole("switch")[1]);
    await user.click(screen.getByRole("button", { name: "delivery" }));
    await user.click(screen.getByRole("button", { name: "rules" }));

    await waitFor(() => expect(upserts()).toHaveLength(3));
    expect(upserts()).toEqual([
      { ...core, campaign_pulse_enabled: false },
      {
        ...core,
        campaign_pulse_enabled: true,
        campaign_pulse_deliver_to_campaigners: true,
        campaign_pulse_deliver_to_team_managers: true,
      },
      {
        ...core,
        campaign_pulse_enabled: true,
        pulse_alert_rules: { rules: 2 },
      },
    ]);
  });

  it("saves the active hours", async () => {
    const user = userEvent.setup();
    await renderPanel();

    await user.type(screen.getByDisplayValue("20"), "1");

    await waitFor(() => expect(upserts()).toHaveLength(1));
    expect(upserts()[0]).toEqual({ ...core, active_hours_end: 201 });
  });
});
