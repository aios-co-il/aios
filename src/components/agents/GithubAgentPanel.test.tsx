import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GithubAgentPanel } from "./GithubAgentPanel";

const invoke = vi
  .fn<(name: string, options: unknown) => Promise<unknown>>()
  .mockResolvedValue({ data: {}, error: null });

const rows: Record<string, unknown> = {
  agent_credentials: null,
  agent_approval_queue: [
    {
      id: "ap1",
      status: "pending",
      action_type: "create_pr",
      description: "לתקן באג",
      created_at: "2026-12-01T10:00:00Z",
    },
  ],
  agent_action_log: [],
};

/** A read chain that resolves to the table's rows. */
function chain(table: string) {
  const result = { data: rows[table], error: null };
  const q = {
    select: () => q,
    eq: () => q,
    order: () => q,
    limit: () => Promise.resolve(result),
    single: () => Promise.resolve(result),
  };
  return q;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => chain(table),
    functions: {
      invoke: (name: string, options: unknown) => invoke(name, options),
    },
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

describe("GithubAgentPanel", () => {
  it("counts pending approvals and approves one through github-agent", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <GithubAgentPanel />
      </QueryClientProvider>,
    );

    const approvalsTab = await screen.findByRole("tab", {
      name: /תור אישורים\s*1/,
    });
    await userEvent.click(approvalsTab);
    expect(await screen.findByText("ממתין")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /אשר/ }));

    expect(invoke).toHaveBeenCalledWith("github-agent", {
      body: { action: "approve_action", tenant_id: "t1", approval_id: "ap1" },
    });
  });
});
