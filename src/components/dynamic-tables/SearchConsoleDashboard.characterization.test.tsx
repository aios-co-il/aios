import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { SearchConsoleDashboard } from "./SearchConsoleDashboard";
import {
  gd,
  gscDashboardCase,
  rec,
} from "./search-console/gscDashboardCases.test-fixture";

vi.mock("./search-console/useSearchConsoleData", () => ({
  useSearchConsoleData: (tableId: string, dateFilter: string) => {
    rec("data", [tableId, dateFilter]);
    return dateFilter === "last_7_days"
      ? gd.c.answers.last_7_days
      : gd.c.answers.other;
  },
}));
vi.mock("@/hooks/useSeoKeywordRelevance", () => ({
  useSeoKeywordRelevance: () => ({ forceIrrelevant: gd.c.forceIrrelevant }),
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast", m),
    error: (m: unknown) => rec("toast", m),
  },
}));
stubRadixPointer();

/** Clickable targets: buttons, tabs, options, sortable heads and checkboxes. */
function targets(): Array<Element> {
  return [
    ...document.querySelectorAll(
      "button, [role=tab], [role=option], [role=combobox], th, input[type=checkbox]",
    ),
  ].filter((el) => !("disabled" in el && el.disabled));
}

/** Logs the top-20 rows the dashboard reports (one stable callback). */
function onTop20(rows: unknown) {
  rec("top20", rows);
}

/** Renders one seeded dashboard, clicks or types, and hashes every shot. */
async function digestOf(seed: number): Promise<string> {
  gd.c = gscDashboardCase(seed);
  gd.log = [];
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  /** The dashboard with the parent's saved language. */
  function view(initialLangFilter: typeof gd.c.props.initialLangFilter) {
    return (
      <SearchConsoleDashboard
        {...gd.c.props}
        initialLangFilter={initialLangFilter}
        onLangFilterChange={(l) => rec("lang", l)}
        onTop20Queries={onTop20}
      />
    );
  }
  const { rerender } = render(view(gd.c.props.initialLangFilter));
  await settle();
  const shots = [html()];
  for (const [kind, pick] of gd.c.actions) {
    const inputs = [
      ...document.querySelectorAll("input[type=text], input:not([type])"),
    ];
    if (kind < 0.25 && inputs.length > 0) {
      const el = inputs[Math.floor(pick * inputs.length)];
      shots.push("type");
      await user.type(el, pick < 0.5 ? "acme" : "ש");
    } else {
      const all = targets();
      if (all.length === 0) {
        break;
      }
      const el = all[Math.floor(pick * all.length)];
      shots.push("click " + (el.textContent ?? ""));
      await user.click(el);
    }
    await settle();
    shots.push(html());
  }
  rerender(view(gd.c.relang));
  await settle();
  shots.push(html());
  cleanup();
  const state = JSON.stringify({ shots, log: gd.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("SearchConsoleDashboard characterization", () => {
  it("renders and reacts the same for 150 seeded dashboards", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 150; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 400_000);
});
