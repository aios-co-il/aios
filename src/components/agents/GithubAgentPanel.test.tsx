import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { GithubAgentPanel } from "./GithubAgentPanel";
import { calls, chain, resetRows, rows } from "./GithubAgentPanel.test-fixture";

const invoke = vi.fn<(name: string, options: unknown) => Promise<unknown>>();
const rpc = vi.fn<(name: string, args: unknown) => Promise<unknown>>();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    rpc: (name: string, args: unknown) => rpc(name, args),
    auth: { getUser: async () => ({ data: { user: { id: "user-a" } } }) },
    functions: {
      invoke: (name: string, options: unknown) => invoke(name, options),
    },
  },
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

vi.mock("sonner", () => ({
  toast: {
    error: (...args: Array<unknown>) => toastError(...args),
    success: (...args: Array<unknown>) => toastSuccess(...args),
  },
}));

/** Hides Radix ids and time zone dependent times from a snapshot. */
function stableHtml(html: string) {
  return html
    .replace(/radix-:r\w+:/g, "radix-id")
    .replace(/\d{1,2}:\d{2}/g, "<time>");
}

/** The writes the panel made, without its reads. */
function writes() {
  return calls
    .filter((call) =>
      call.ops.some((op) => op[0] === "insert" || op[0] === "update"),
    )
    .map((call) => [call.table, call.ops]);
}

/** Renders the panel and opens one of its tabs. */
async function openTab(name: RegExp) {
  const user = userEvent.setup();
  const view = render(withTestQuery(<GithubAgentPanel />));
  await user.click(await screen.findByRole("tab", { name }));
  return { user, ...view };
}

describe("GithubAgentPanel", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T12:00:00Z"));
    resetRows();
    invoke.mockReset();
    invoke.mockResolvedValue({ data: {}, error: null });
    rpc.mockReset();
    rpc.mockResolvedValue({ data: null, error: null });
    toastError.mockReset();
    toastSuccess.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reads only its tenant's rows", async () => {
    render(withTestQuery(<GithubAgentPanel />));

    await screen.findByRole("tab", { name: /תור אישורים\s*1/ });
    const reads = Object.fromEntries(
      calls.map((call) => [call.table, call.ops]),
    );
    expect(reads).toEqual({
      agent_credentials: [
        ["select", "id, credential_name, metadata"],
        ["eq", "tenant_id", "t1"],
        ["eq", "credential_type", "github_token"],
        ["single"],
      ],
      agent_approval_queue: [
        ["select", "*"],
        ["eq", "tenant_id", "t1"],
        ["order", "created_at", { ascending: false }],
        ["limit", 20],
      ],
      agent_action_log: [
        ["select", "*"],
        ["eq", "tenant_id", "t1"],
        ["order", "created_at", { ascending: false }],
        ["limit", 30],
      ],
    });
  });

  it("counts pending approvals, approves one and rejects one", async () => {
    const { user, container } = await openTab(/תור אישורים\s*1/);

    expect(await screen.findByText("ממתין")).toBeTruthy();
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await user.click(screen.getByRole("button", { name: /אשר/ }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("אושר!"));
    await user.click(screen.getByRole("button", { name: /דחה/ }));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith("נדחה"));

    expect(invoke.mock.calls).toEqual([
      [
        "github-agent",
        {
          body: {
            action: "approve_action",
            tenant_id: "t1",
            approval_id: "ap1",
          },
        },
      ],
      [
        "github-agent",
        {
          body: {
            action: "reject_action",
            tenant_id: "t1",
            approval_id: "ap1",
          },
        },
      ],
    ]);
  });

  it("sends a support chat and shows the answer", async () => {
    invoke.mockResolvedValue({
      data: { response: "בדקתי את הקוד", action_needed: false },
      error: null,
    });
    const user = userEvent.setup();
    const { container } = render(withTestQuery(<GithubAgentPanel />));

    await user.type(
      await screen.findByPlaceholderText(/תאר את הבעיה/),
      "יש שגיאה",
    );
    await user.click(screen.getByRole("button", { name: /שלח/ }));

    expect(await screen.findByText("בדקתי את הקוד")).toBeTruthy();
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    expect(invoke).toHaveBeenCalledWith("github-agent", {
      body: { action: "chat_support", tenant_id: "t1", message: "יש שגיאה" },
    });
  });

  it("shows the action log", async () => {
    const { container } = await openTab(/היסטוריה/);

    await screen.findByText(/read_file/);
    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
  });

  it("saves a new token through the Vault RPC, never into the table", async () => {
    const { user, container } = await openTab(/הגדרות/);

    expect(stableHtml(container.innerHTML)).toMatchSnapshot();
    await user.type(screen.getByPlaceholderText(/ghp_/), "ghp_new");
    await user.type(screen.getByPlaceholderText("owner/repo"), "o/r");
    await user.click(screen.getByRole("button", { name: "שמור Token" }));

    await waitFor(() =>
      expect(toastSuccess).toHaveBeenCalledWith("GitHub Token נשמר בהצלחה"),
    );
    expect(rpc.mock.calls).toEqual([
      [
        "save_github_agent_token",
        { p_tenant_id: "t1", p_token: "ghp_new", p_repo: "o/r" },
      ],
    ]);
    expect(writes()).toEqual([]);
  });

  it("replaces a stored token the same way", async () => {
    rows.agent_credentials = { id: "cred-1", metadata: { repo: "o/old" } };
    const { user } = await openTab(/הגדרות/);

    await user.type(screen.getByPlaceholderText(/ghp_/), "ghp_next");
    await user.click(await screen.findByRole("button", { name: "עדכן Token" }));

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    expect(rpc.mock.calls[0]?.[0]).toBe("save_github_agent_token");
    expect(writes()).toEqual([]);
  });

  it("reports a refused save instead of claiming success", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { message: "not a member of this organization" },
    });
    const { user } = await openTab(/הגדרות/);

    await user.type(screen.getByPlaceholderText(/ghp_/), "ghp_x");
    await user.click(screen.getByRole("button", { name: "שמור Token" }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith(
        "שגיאה: not a member of this organization",
      ),
    );
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});
