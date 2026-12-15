import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { CashFlowTab } from "./CashFlowTab";

describe("CashFlowTab tenant-scoped queries", () => {
  it("does not request accounting data without a selected tenant", () => {
    render(withTestQuery(<CashFlowTab />));

    expect(backend.from).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "ייצוא CSV" }),
    ).not.toBeInTheDocument();
  });

  it("loads the selected tenant's cashflow before exposing its export", async () => {
    backend.tenantId = "tenant-1";
    render(withTestQuery(<CashFlowTab />));

    expect(
      await screen.findByRole("button", { name: "ייצוא CSV" }),
    ).toBeInTheDocument();
    expect(backend.tenantRead).toHaveBeenCalledWith("clients", "tenant-1");
    expect(
      backend.tenantRead.mock.calls.every(
        ([, tenantId]) => tenantId === "tenant-1",
      ),
    ).toBe(true);
  });
});

describe("CashFlowTab figures", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 10));
    backend.tenantId = "tenant-1";
    backend.rows = cashflowRows;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sums expected and actual money per agency and in total", async () => {
    render(withTestQuery(<CashFlowTab />));

    await screen.findByRole("button", { name: "ייצוא CSV" });

    expect(rowTexts("North")[0]).toBe("North₪1,400₪1,000₪500₪300₪900₪700₪-200");
    expect(rowTexts("ללא סוכנות")[0]).toBe("ללא סוכנות₪500₪0₪0₪0₪500₪0₪-500");
    expect(rowTexts("סה״כ")[0]).toBe("סה״כ₪1,900₪1,000₪500₪300₪1,400₪700₪-700");
  });

  it("forecasts each agency's next three months from retainers, fixed costs and one-time income", async () => {
    render(withTestQuery(<CashFlowTab />));

    await screen.findByRole("button", { name: "ייצוא CSV" });

    expect(rowTexts("North")[1]).toBe(
      "North₪500₪1,000 − ₪500₪500₪1,000 − ₪500₪500₪1,000 − ₪500",
    );
    expect(rowTexts("ללא סוכנות")[1]).toBe(
      "ללא סוכנות₪550₪550 − ₪0₪500₪500 − ₪0₪500₪500 − ₪0",
    );
    expect(rowTexts("סה״כ")[1]).toBe("סה״כ₪1,050₪1,000₪1,000");
  });

  it("records a one-time income as collected from the agency drill-down", async () => {
    const user = userEvent.setup();
    render(withTestQuery(<CashFlowTab />));
    await screen.findByRole("button", { name: "ייצוא CSV" });

    await user.click(screen.getAllByRole("row", { name: /^North/ })[0]);
    const dialog = await screen.findByRole("dialog");
    const oneTimeRow = within(dialog).getByRole("row", { name: /Setup/ });
    await user.click(within(oneTimeRow).getByRole("switch"));

    await waitFor(() => expect(backend.insert).toHaveBeenCalledTimes(1));
    expect(backend.insert).toHaveBeenCalledWith("income_payments", {
      tenant_id: "tenant-1",
      client_id: "c-1",
      client_name: "Acme",
      amount: 400,
      payment_month: "2026-12",
      received_at: new Date(2026, 11, 10).toISOString(),
    });
  });
});

/** Text of every table row whose first cell is `name`, in page order. */
function rowTexts(name: string): Array<string> {
  return screen
    .getAllByRole("row")
    .filter((row) => row.firstElementChild?.textContent === name)
    .map((row) => row.textContent ?? "");
}

const cashflowRows: Record<string, Array<unknown>> = {
  agencies: [{ id: "a-1", name: "North" }],
  clients: [
    {
      id: "c-1",
      name: "Acme",
      agency_id: "a-1",
      retainer: 1000,
      monthly_fixed_expense: 200,
      status: "active",
    },
    {
      id: "c-2",
      name: "Solo",
      agency_id: null,
      retainer: 500,
      monthly_fixed_expense: 0,
      status: "active",
    },
  ],
  suppliers: [
    {
      id: "s-1",
      name: "Printer",
      payment_1: 300,
      agency_id_1: "a-1",
      payment_2: null,
      agency_id_2: null,
      payment_3: null,
      agency_id_3: null,
    },
  ],
  one_time_incomes: [
    {
      id: "o-1",
      client_id: "c-1",
      product_name: "Setup",
      amount: 400,
      payment_month: "2026-12",
      is_paid: false,
    },
    {
      id: "o-2",
      client_id: "c-2",
      product_name: "Extra",
      amount: 50,
      payment_month: "2027-01",
      is_paid: false,
    },
  ],
  income_payments: [
    {
      id: "p-1",
      client_id: "c-1",
      amount: 1000,
      payment_month: "2026-12",
      received_at: "2026-12-05T10:00:00Z",
    },
  ],
  expense_payments: [
    {
      id: "e-1",
      expense_type: "supplier_payment",
      expense_id: "s-1",
      amount: 300,
      payment_month: "2026-12",
      paid_at: "2026-12-06T10:00:00Z",
    },
  ],
};

type QueryResult = { data: Array<unknown>; error: null };
type ReadQuery = PromiseLike<QueryResult> & {
  select: () => ReadQuery;
  eq: (column: string, value: string) => ReadQuery;
  in: () => ReadQuery;
  insert: (row: unknown) => Promise<{ error: null }>;
};

const backend = vi.hoisted(() => ({
  tenantId: null as string | null,
  from: vi.fn<(table: string) => ReadQuery>(),
  tenantRead: vi.fn<(table: string, tenantId: string) => void>(),
  insert: vi.fn<(table: string, row: unknown) => void>(),
  rows: {} as Record<string, Array<unknown>>,
}));

vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: backend.tenantId }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: backend.from },
}));

vi.mock("recharts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("recharts")>()),
  ResponsiveContainer: () => null,
}));

beforeEach(() => {
  backend.tenantId = null;
  backend.tenantRead.mockClear();
  backend.insert.mockClear();
  backend.rows = {};
  backend.from.mockReset().mockImplementation((table) => {
    const response = Promise.resolve<QueryResult>({
      data: backend.rows[table] ?? [],
      error: null,
    });
    const query: ReadQuery = {
      select: () => query,
      eq: (column, value) => {
        if (column === "tenant_id") {
          backend.tenantRead(table, value);
        }
        return query;
      },
      in: () => query,
      insert: async (row) => {
        backend.insert(table, row);
        return { error: null };
      },
      then: response.then.bind(response),
    };
    return query;
  });
});
