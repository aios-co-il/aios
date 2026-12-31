import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OpenFindingsList } from "./OpenFindingsList";

type ListResult = { data: Array<unknown>; error: { message: string } | null };

const result = vi.hoisted(() => {
  const state: { value: ListResult; filters: Array<Array<unknown>> } = {
    value: { data: [], error: null },
    filters: [],
  };
  return state;
});

const rpc = vi.hoisted(() => vi.fn(async () => ({ error: null })));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));

vi.mock("@/integrations/supabase/client", () => {
  const chain = {
    select: () => chain,
    eq: (...args: Array<unknown>) => {
      result.filters.push(args);
      return chain;
    },
    in: () => chain,
    order: () => chain,
    limit: () => Promise.resolve(result.value),
  };
  return { supabase: { from: () => chain, rpc } };
});

/** Renders the list with a fresh query client (no retries). */
function renderList() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <OpenFindingsList />
    </QueryClientProvider>,
  );
}

describe("OpenFindingsList", () => {
  it("lists the tenant's open findings with their codes and kinds", async () => {
    result.value = {
      data: [
        {
          id: "f1",
          short_code: 231,
          kind: "no_campaigner",
          severity: "warning",
          summary_he: "לקוח א: אין קמפיינר",
          status: "open",
        },
      ],
      error: null,
    };
    renderList();
    expect(await screen.findByText("לקוח א: אין קמפיינר")).toBeInTheDocument();
    expect(screen.getByText("#231")).toBeInTheDocument();
    expect(screen.getByText("לקוח בלי קמפיינר")).toBeInTheDocument();
    expect(result.filters).toContainEqual(["tenant_id", "t1"]);
  });

  it("confirms an unknown person of a budget change as ours", async () => {
    const finding = { kind: "budget_change", severity: "critical" };
    result.value = {
      data: [
        {
          ...finding,
          id: "f1",
          short_code: 1,
          summary_he: "לא מוכר",
          evidence: { unknown_actors: ["meta:999"] },
        },
        {
          ...finding,
          id: "f2",
          short_code: 2,
          summary_he: "איש צוות",
          evidence: { unknown_actors: [] },
        },
      ],
      error: null,
    };
    renderList();
    const buttons = await screen.findAllByRole("button", {
      name: "זה אחד משלנו",
    });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith("carmen_finding_set_status", {
        p_finding_id: "f1",
        p_status: "dismissed",
      }),
    );
  });

  it("says so when the findings cannot be loaded", async () => {
    result.value = { data: [], error: { message: "denied" } };
    renderList();
    expect(
      await screen.findByText("לא הצלחנו לטעון את הממצאים."),
    ).toBeInTheDocument();
  });
});
