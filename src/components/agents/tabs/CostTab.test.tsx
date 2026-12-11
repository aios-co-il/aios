import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CostTab } from "./CostTab";

type Call = { op: string; args: Array<unknown> };

const now = new Date().toISOString();
const rows = [
  {
    created_at: now,
    status: "ok",
    tokens_in: 1000,
    tokens_out: 500,
    cost_usd: 0.25,
    duration_ms: 2000,
    model: "model-a",
    action_type: "chat",
  },
  {
    created_at: now,
    status: "error",
    tokens_in: 200,
    tokens_out: null,
    cost_usd: "0.5",
    duration_ms: 1000,
    model: null,
    action_type: "chat",
  },
];

const calls: Array<Call> = [];

/** A PostgREST-like chain that records its calls and resolves to `rows`. */
function chain(): Record<string, unknown> {
  const target: Record<string, unknown> = {
    then: (resolve: (v: unknown) => unknown) =>
      resolve({ data: rows, error: null }),
  };
  for (const op of ["select", "eq", "gte", "order", "limit"]) {
    target[op] = (...args: Array<unknown>) => {
      calls.push({ op, args });
      return target;
    };
  }
  return target;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      calls.push({ op: "from", args: [table] });
      return chain();
    },
  },
}));

describe("CostTab", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("reads the agent's own tenant rows and sums them", async () => {
    render(withTestQuery(<CostTab agent={{ id: "a1", tenant_id: "t1" }} />));

    expect(await screen.findByText("$0.7500")).toBeInTheDocument();
    expect(calls).toContainEqual({ op: "from", args: ["agent_action_log"] });
    expect(calls).toContainEqual({ op: "eq", args: ["agent_id", "a1"] });
    expect(calls).toContainEqual({ op: "eq", args: ["tenant_id", "t1"] });
    expect(calls).toContainEqual({ op: "limit", args: [5000] });
    expect(screen.getByText("2 ריצות")).toBeInTheDocument();
    expect(
      screen.getByText((1700).toLocaleString("he-IL")),
    ).toBeInTheDocument();
    expect(screen.getByText("1500ms")).toBeInTheDocument();
    expect(screen.getByText("3.0s סה״כ")).toBeInTheDocument();
    expect(screen.getByText("50.0% שגיאה")).toBeInTheDocument();
    expect(screen.getByText("model-a")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("$0.5000")).toBeInTheDocument();
  });

  it("reads 30 days back when the range changes", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<CostTab agent={{ id: "a1", tenant_id: "t1" }} />));
    await screen.findByText("$0.7500");
    const firstFrom = calls.find((c) => c.op === "gte")?.args[1] as string;

    await user.click(screen.getByRole("tab", { name: "30 ימים" }));

    await waitFor(() =>
      expect(calls.filter((c) => c.op === "gte")).toHaveLength(2),
    );
    const secondFrom = calls.filter((c) => c.op === "gte")[1].args[1] as string;
    const daysBack =
      (new Date(firstFrom).getTime() - new Date(secondFrom).getTime()) /
      86_400_000;
    expect(Math.round(daysBack)).toBe(23);
  });
});
