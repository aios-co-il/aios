import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { SeoGeoWorkflowStudio } from "./SeoGeoWorkflowStudio";
import {
  seedSeoDb,
  seoDb as db,
} from "../departments/SeoGeoDepartment.test-fixture";
import { seedStudio } from "./SeoGeoWorkflowStudio.test-fixture";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/integrations/supabase/client", async () => {
  const { seoDb } =
    await import("../departments/SeoGeoDepartment.test-fixture");
  return {
    supabase: { from: seoDb.from, functions: { invoke: seoDb.invoke } },
  };
});
vi.mock("@/lib/seoGeoDb", async () => {
  const { seoDb } =
    await import("../departments/SeoGeoDepartment.test-fixture");
  return { seoGeoDb: { from: seoDb.from } };
});
vi.mock("./SeoGeoArticlePreviewDialog", () => ({
  SeoGeoArticlePreviewDialog: ({
    entry,
    open,
  }: {
    entry: { title: string } | null;
    open: boolean;
  }) => (open ? <div role="dialog">preview of {entry?.title}</div> : null),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-15T09:00:00Z"));
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.scrollIntoView = () => {};
  seedSeoDb();
  toast.success.mockReset();
  toast.error.mockReset();
  seedStudio();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Render the studio for item-1 with an approved plan. */
function renderStudio(
  payload: Record<string, unknown> = {
    seo_plan: { contentPlan: [] },
    seo_plan_status: "approved",
  },
) {
  const onPlanRefresh = vi.fn();
  render(
    <SeoGeoWorkflowStudio
      workItem={{ id: "item-1", title: "SEO", payload, client_id: "client-1" }}
      tenantId="tenant-1"
      clientId="client-1"
      onPlanRefresh={onPlanRefresh}
    />,
    { wrapper: createTestQueryHarness().wrapper },
  );
  return onPlanRefresh;
}

/** The month navigation button with the given chevron. */
function monthButton(icon: string) {
  const svg = document.querySelector(`svg.lucide-${icon}`);
  const button = svg?.closest("button");
  if (!button) {
    throw new Error(`no ${icon} button`);
  }
  return button;
}

/** The calls, toasts and rows a scenario leaves behind. */
function outcome() {
  return {
    invoke: db.invoke.mock.calls,
    toasts: {
      success: toast.success.mock.calls,
      error: toast.error.mock.calls,
    },
    writes: db.calls.filter((call) =>
      call.ops.some((op) => op.startsWith("update") || op === "insert"),
    ),
    entries: db.tables.seo_geo_calendar_entries,
    keywords: db.tables.seo_geo_keywords,
    programs: db.tables.seo_geo_programs,
  };
}

describe("SEO/GEO workflow studio", () => {
  test("approves, writes, publishes and materializes from the gantt", async () => {
    const user = userEvent.setup();
    const onPlanRefresh = renderStudio();
    await waitFor(() =>
      expect(screen.getAllByText("מאמר e1").length).toBeGreaterThan(0),
    );
    expect(screen.queryByText("מאמר e4")).not.toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "אשר" })[0]);
    await waitFor(() =>
      expect(db.tables.seo_geo_calendar_entries[0].approval_status).toBe(
        "approved",
      ),
    );
    await user.click(screen.getByRole("button", { name: "כתבי כל המאושרים" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(2));
    await user.click(screen.getAllByRole("button", { name: "פרסם" })[0]);
    await user.click(screen.getByRole("button", { name: "פרסם מוכנים ל-WP" }));
    await user.click(screen.getByRole("button", { name: "הכנס תוכנית לגאנט" }));
    await waitFor(() => expect(onPlanRefresh).toHaveBeenCalled());
    await user.click(screen.getAllByRole("button", { name: "בטל" })[0]);
    await user.click(screen.getAllByRole("button", { name: "פריוויו" })[0]);
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "preview of מאמר",
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(5));
    expect(outcome()).toMatchSnapshot();
  });

  test("walks the months and edits keywords and program settings", async () => {
    const user = userEvent.setup();
    renderStudio({});
    expect(await screen.findByText("אוקטובר 2026")).toBeInTheDocument();
    await user.click(monthButton("chevron-left"));
    expect(await screen.findByText("נובמבר 2026")).toBeInTheDocument();
    expect(screen.getAllByText("מאמר e4").length).toBeGreaterThan(0);
    await user.click(monthButton("chevron-right"));
    await user.click(screen.getByRole("tab", { name: "ביטויים" }));
    const boxes = await screen.findAllByRole("checkbox");
    await user.click(boxes[1]);
    await waitFor(() =>
      expect(db.tables.seo_geo_keywords[1].promoted).toBe(true),
    );
    await user.click(screen.getByRole("switch"));
    await waitFor(() =>
      expect(db.tables.seo_geo_programs[0].auto_approve).toBe(true),
    );
    await user.click(screen.getByRole("tab", { name: "אסטרטגיה" }));
    expect(
      screen.getByText("בנה תוכנית עם כרמן מהכפתור למעלה."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "הכנס תוכנית לגאנט" }),
    ).toBeDisabled();
    expect(outcome()).toMatchSnapshot();
  });

  test("chats with Carmen and reports failures", async () => {
    const user = userEvent.setup();
    renderStudio();
    await waitFor(() =>
      expect(screen.getAllByText("מאמר e1").length).toBeGreaterThan(0),
    );
    await user.type(screen.getByRole("textbox"), "אשרי הכל");
    await user.click(screen.getByRole("button", { name: "שלח" }));
    expect(await screen.findByText("בוצע")).toBeInTheDocument();
    db.invoke.mockImplementation(async () => ({
      data: null,
      error: new Error("אין מפתח"),
    }));
    await user.type(screen.getByRole("textbox"), "עוד");
    await user.click(screen.getByRole("button", { name: "שלח" }));
    await user.click(screen.getByRole("button", { name: "כתבי כל המאושרים" }));
    await user.click(screen.getAllByRole("button", { name: "פרסם" })[0]);
    await user.click(screen.getByRole("button", { name: "הכנס תוכנית לגאנט" }));
    db.invoke.mockImplementation(async () => ({
      data: { error: "שגיאת שרת" },
      error: null,
    }));
    await user.click(screen.getAllByRole("button", { name: "כתוב" })[0]);
    await waitFor(() =>
      expect(toast.error.mock.calls.length).toBeGreaterThanOrEqual(5),
    );
    expect(outcome()).toMatchSnapshot();
  });

  test("creates the program when the project has none", async () => {
    db.tables.seo_geo_programs.length = 0;
    renderStudio();
    await waitFor(() => expect(db.tables.seo_geo_programs).toHaveLength(1));
    await waitFor(() => expect(screen.getByRole("switch")).toBeEnabled());
    expect(
      within(document.body).getByText("אתר WordPress"),
    ).toBeInTheDocument();
    expect(outcome()).toMatchSnapshot();
  });
});
