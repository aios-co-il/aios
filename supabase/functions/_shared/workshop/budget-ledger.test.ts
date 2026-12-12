import { assertStrictEquals } from "jsr:@std/assert@1";
import { checkBudget } from "./budget-check.ts";
import {
  refundBudget,
  settleProduction,
  spendBudget,
} from "./budget-ledger.ts";
import { approvalCode, budgetOf, requestBudget } from "./budget.ts";
import type { Quote } from "./budget-types.ts";

const film: Quote = {
  tool: "workshop_produce_video",
  engine: "higgsfield",
  count: 5,
  usd: 2.5,
};

const yes = `מאשר תקציב ${approvalCode("tok")}`;

/** A $10 budget that has spent the $2.50 quote of one five-clip film. */
function filmBudget() {
  const priced = checkBudget(
    { workshop_budget: { cap_usd: 10, spent_usd: 0, unit_usd: {} } },
    film,
    {},
  );
  assertStrictEquals(priced.ok, true);
  if (!priced.ok) {
    throw new Error("budget refused");
  }
  return spendBudget(priced.payload, "workshop_produce_video", 5);
}

Deno.test("a finished film counts what it really cost, not its quote", () => {
  const quoted = filmBudget();
  assertStrictEquals(budgetOf(quoted).spent_usd, 2.5);
  const dearer = budgetOf(
    settleProduction(quoted, { usd: 4.2, inFlight: false }),
  );
  assertStrictEquals(dearer.spent_usd, 4.2);
  const cheaper = budgetOf(
    settleProduction(quoted, { usd: 1.1, inFlight: false }),
  );
  assertStrictEquals(cheaper.spent_usd, 1.1);
});

Deno.test(
  "while the film is still running the larger of quote and real charge counts",
  () => {
    const quoted = filmBudget();
    assertStrictEquals(
      budgetOf(settleProduction(quoted, { usd: 0.4, inFlight: true }))
        .spent_usd,
      2.5,
    );
    assertStrictEquals(
      budgetOf(settleProduction(quoted, { usd: 3, inFlight: true })).spent_usd,
      3,
    );
  },
);

Deno.test("settling twice does not count the film twice", () => {
  const once = settleProduction(filmBudget(), { usd: 4.2, inFlight: false });
  const twice = settleProduction(once, { usd: 4.2, inFlight: false });
  assertStrictEquals(budgetOf(twice).spent_usd, 4.2);
});

Deno.test(
  "a second film counts its own quote once, on top of what the first one cost",
  () => {
    // The first film was quoted $2.50 and really cost $2.
    const first = settleProduction(filmBudget(), { usd: 2, inFlight: false });
    const checked = checkBudget(first, film, {});
    if (!checked.ok) {
      throw new Error("budget refused");
    }
    const second = spendBudget(checked.payload, "workshop_produce_video", 5);
    assertStrictEquals(budgetOf(second).spent_usd, 4.5);
    // Nothing new charged yet: the first film's cost and the second's quote.
    const running = settleProduction(second, { usd: 2, inFlight: true });
    assertStrictEquals(budgetOf(running).spent_usd, 4.5);
    // Both done: what the two films really cost, $2 and $1.50.
    const done = settleProduction(running, { usd: 3.5, inFlight: false });
    assertStrictEquals(budgetOf(done).spent_usd, 3.5);
    assertStrictEquals(
      budgetOf(settleProduction(done, { usd: 3.5, inFlight: false })).spent_usd,
      3.5,
    );
  },
);

Deno.test("pictures that were not made give their reservation back", () => {
  const still: Quote = {
    tool: "workshop_make_stills",
    engine: "google",
    count: 4,
    usd: 0.4,
  };
  const checked = checkBudget(
    { workshop_budget: { cap_usd: 5, spent_usd: 0, unit_usd: {} } },
    still,
    {},
  );
  if (!checked.ok) {
    throw new Error("budget refused");
  }
  const spent = spendBudget(checked.payload, "workshop_make_stills", 4);
  assertStrictEquals(budgetOf(spent).spent_usd, 0.4);
  assertStrictEquals(
    budgetOf(refundBudget(spent, "workshop_make_stills", 3)).spent_usd,
    0.1,
  );
});

Deno.test("approving a budget keeps what was already settled", () => {
  const settled = settleProduction(filmBudget(), { usd: 4.2, inFlight: false });
  const { payload } = requestBudget(settled, 20, "turn-1", "tok");
  const check = checkBudget(
    payload,
    { ...film, usd: 10 },
    { turnId: "turn-2", userText: yes },
  );
  assertStrictEquals(check.ok, true);
  if (!check.ok) {
    return;
  }
  const budget = budgetOf(check.payload);
  assertStrictEquals(budget.spent_usd, 4.2);
  assertStrictEquals(budget.production_usd, 4.2);
});
