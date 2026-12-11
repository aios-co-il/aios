import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { SeoContentPlanReview } from "./SeoContentPlanReview";
import type { SeoPayload } from "./seoPayload";

const fake = vi.hoisted(() => {
  const log: Array<unknown> = [];
  const state: {
    updateError: Error | null;
    invokeResult: { data: unknown; error: Error | null };
  } = { updateError: null, invokeResult: { data: {}, error: null } };
  const toast = {
    success: vi.fn((m: string) => log.push(["toast.success", m])),
    error: vi.fn((m: string) => log.push(["toast.error", m])),
  };
  /** Fake supabase.from that records update(...).eq(...) calls. */
  function from(table: string) {
    return {
      update(values: unknown) {
        return {
          eq(column: string, value: string) {
            log.push(["update", table, values, column, value]);
            return Promise.resolve({ error: state.updateError });
          },
        };
      },
    };
  }
  const invoke = vi.fn((name: string, options: unknown) => {
    log.push(["invoke", name, options]);
    return Promise.resolve(state.invokeResult);
  });
  return { log, state, toast, from, invoke };
});

vi.mock("sonner", () => ({ toast: fake.toast }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: fake.from, functions: { invoke: fake.invoke } },
}));

beforeEach(() => {
  fake.log.length = 0;
  fake.state.updateError = null;
  fake.state.invokeResult = { data: {}, error: null };
});

/** A payload with a two-item plan, intake research and a horizon. */
function payload(overrides: Partial<SeoPayload> = {}): SeoPayload {
  return {
    seo_horizon_months: 6,
    seo_research: {
      keyword_seeds: ["dentist", "implants"],
      competitors: ["a.co.il", "b.co.il"],
    },
    seo_plan: {
      pillars: ["kept"],
      contentPlan: [
        {
          title: "First",
          primaryKeyword: "dentist",
          contentType: "pillar",
          priority: "high",
          angle: "geo",
        },
        { title: "Second", primaryKeyword: "implants" },
      ],
    },
    ...overrides,
  } as SeoPayload;
}

/** Render the review and return its callbacks. */
function renderReview(p: SeoPayload | null = payload()) {
  const onUpdated = vi.fn();
  const onApproved = vi.fn();
  const view = render(
    <SeoContentPlanReview
      workItemId="item-1"
      payload={p}
      onUpdated={onUpdated}
      onApproved={onApproved}
    />,
  );
  return { onUpdated, onApproved, view };
}

describe("SeoContentPlanReview", () => {
  test("shows the empty state without a content plan", () => {
    const { view } = renderReview(payload({ seo_plan: { contentPlan: [] } }));
    expect(view.container.innerHTML).toMatchSnapshot();
  });

  test("renders research, items and the pending badge", () => {
    const { view } = renderReview();
    expect(view.container.innerHTML).toMatchSnapshot();
  });

  test("hides approve once the plan is approved", () => {
    renderReview(payload({ seo_plan_status: "approved" }));
    expect(screen.getByText("אושרה")).toBeTruthy();
    expect(screen.queryByText("אשר תוכנית תוכן")).toBeNull();
  });

  test("edits, adds and removes items, then saves the whole payload", async () => {
    const user = userEvent.setup();
    const { onUpdated, onApproved } = renderReview();
    const titles = screen.getAllByPlaceholderText("כותרת מאמר");
    await user.clear(titles[1]);
    await user.type(titles[1], "Renamed");
    await user.type(screen.getAllByPlaceholderText("ביטוי ראשי")[1], "+x");
    await user.type(
      screen.getAllByPlaceholderText("סוג (pillar/article…)")[1],
      "faq",
    );
    await user.type(screen.getAllByPlaceholderText("זווית / GEO")[1], "why");
    await user.click(screen.getByText("הוסף פריט"));
    await user.type(screen.getAllByPlaceholderText("כותרת מאמר")[2], "New");
    const deletes = screen
      .getAllByRole("button")
      .filter((b) => b.querySelector(".text-destructive"));
    await user.click(deletes[0]);
    await user.click(screen.getByText("שמור עריכה ידנית"));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1));
    expect(onApproved).not.toHaveBeenCalled();
    expect(fake.log).toMatchSnapshot();
  });

  test("approve saves the approved status and calls onApproved", async () => {
    const user = userEvent.setup();
    const { onUpdated, onApproved } = renderReview();
    await user.click(screen.getByText("אשר תוכנית תוכן"));
    await waitFor(() => expect(onApproved).toHaveBeenCalledTimes(1));
    expect(onUpdated).toHaveBeenCalledTimes(1);
    expect(fake.log).toMatchSnapshot();
  });

  test("a failed approve save still calls onApproved (current behaviour)", async () => {
    fake.state.updateError = new Error("denied");
    const user = userEvent.setup();
    const { onUpdated, onApproved } = renderReview();
    await user.click(screen.getByText("אשר תוכנית תוכן"));
    await waitFor(() => expect(onApproved).toHaveBeenCalledTimes(1));
    expect(onUpdated).not.toHaveBeenCalled();
    expect(fake.log).toEqual([
      expect.arrayContaining(["update"]),
      ["toast.error", "denied"],
    ]);
  });

  test("revise asks for feedback first", async () => {
    const user = userEvent.setup();
    renderReview();
    await user.click(screen.getByText("כרמן — עדכן לפי ההערות"));
    expect(fake.log).toEqual([["toast.error", "כתוב הערות לכרמן לפני שליחה"]]);
  });

  test("revise calls the plan function, then marks the plan pending", async () => {
    const user = userEvent.setup();
    const { onUpdated } = renderReview(
      payload({ seo_horizon_months: undefined }),
    );
    await user.type(
      screen.getByPlaceholderText(/לדוגמה/),
      "  more commercial ",
    );
    await user.click(screen.getByText("כרמן — עדכן לפי ההערות"));
    await waitFor(() => expect(onUpdated).toHaveBeenCalledTimes(1));
    expect(
      (screen.getByPlaceholderText(/לדוגמה/) as HTMLTextAreaElement).value,
    ).toBe("");
    expect(fake.log).toMatchSnapshot();
  });

  test.each([
    ["invoke error", { data: null, error: new Error("boom") }, "boom"],
    ["data.error", { data: { error: "no plan" }, error: null }, "no plan"],
    [
      "non-Error throw",
      { data: null, error: "x" as unknown as Error },
      "עדכון תוכנית נכשל",
    ],
  ])("revise reports %s without updating", async (_n, result, message) => {
    fake.state.invokeResult = result;
    const user = userEvent.setup();
    const { onUpdated } = renderReview();
    await user.type(screen.getByPlaceholderText(/לדוגמה/), "fix");
    await user.click(screen.getByText("כרמן — עדכן לפי ההערות"));
    await waitFor(() =>
      expect(fake.log).toContainEqual(["toast.error", message]),
    );
    expect(
      fake.log.filter((e) => (e as Array<unknown>)[0] === "update"),
    ).toEqual([]);
    expect(onUpdated).not.toHaveBeenCalled();
  });
});
