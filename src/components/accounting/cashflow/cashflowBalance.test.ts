import { describe, expect, it } from "vitest";
import { buildBalanceChart } from "./cashflowBalance";
import type { CashFlowData } from "./cashflowTypes";

const data: CashFlowData = {
  selectedMonth: "2026-02",
  agencies: [{ id: "a-1", name: "North" }],
  clients: [
    {
      id: "c-1",
      name: "Acme",
      agency_id: "a-1",
      retainer: 1000,
      monthly_fixed_expense: 100,
      status: "active",
    },
  ],
  suppliers: [],
  oneTimeIncomes: [
    {
      id: "o-1",
      client_id: "c-1",
      product_name: "Setup",
      amount: 300,
      payment_month: "2026-02",
      is_paid: false,
    },
  ],
  incomePayments: [
    {
      id: "p-1",
      client_id: "c-1",
      amount: 1000,
      payment_month: "2026-02",
      received_at: "2026-02-10T12:00:00",
    },
  ],
  expensePayments: [],
};

describe("buildBalanceChart", () => {
  it("adds actual money on its day and expected money on day 1 and day 15", () => {
    const points = buildBalanceChart(data, "all");

    expect(points).toHaveLength(28);
    expect(points[0]).toEqual({ day: 1, actual: 0, expected: 900 });
    expect(points[9]).toEqual({ day: 10, actual: 1000, expected: 900 });
    expect(points[14]).toEqual({ day: 15, actual: 1000, expected: 1200 });
  });

  it("leaves out other agencies' money", () => {
    const points = buildBalanceChart(data, "__unassigned__");

    expect(points.at(-1)).toEqual({ day: 28, actual: 0, expected: 0 });
  });
});
