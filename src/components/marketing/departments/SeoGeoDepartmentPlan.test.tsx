import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { SeoGeoDepartment } from "./SeoGeoDepartment";
import { ALL_CLIENTS_FILTER } from "../clientFilter";
import { seedSeoDb, seoDb as db } from "./SeoGeoDepartment.test-fixture";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock("sonner", () => ({ toast }));
vi.mock("@/integrations/supabase/client", async () => {
  const { seoDb } = await import("./SeoGeoDepartment.test-fixture");
  return {
    supabase: { from: seoDb.from, functions: { invoke: seoDb.invoke } },
  };
});
vi.mock("@/lib/seoGeoDb", async () => {
  const { seoDb } = await import("./SeoGeoDepartment.test-fixture");
  return { seoGeoDb: { from: seoDb.from } };
});
vi.mock("@/components/marketing/lib/ensurePipeline", () => ({
  ensurePipelineForClient: async () => ({ id: "pipeline-seo-1" }),
}));
vi.mock("@/components/marketing/publishing/PublishingStudio", () => ({
  PublishingStudio: ({ tenantId }: { tenantId: string }) => (
    <div>PBN studio of {tenantId}</div>
  ),
}));

const plan = {
  strategy: { objective: "להוביל בחיפוש", audience: "מנהלי IT" },
  clusters: [
    {
      name: "אבטחה",
      priority: "high",
      pillarKeyword: "אבטחת מידע",
      supportingKeywords: ["סייבר", "SOC"],
      intent: "מסחרי",
      evidence: "Ahrefs",
    },
  ],
  contentPlan: [
    {
      title: "מדריך SOC",
      angle: "למנהלים",
      primaryKeyword: "SOC",
      cluster: "אבטחה",
      intent: "מידע",
      contentType: "guide",
      priority: "medium",
    },
  ],
  geo: {
    questions: ["מה זה SOC?"],
    entities: ["המותג"],
    citationTargets: ["ויקיפדיה"],
    schemaRecommendations: ["FAQPage"],
  },
  technicalPriorities: [
    { issue: "מהירות", priority: "low", impact: "דירוג", action: "דחיסה" },
  ],
};

beforeEach(() => {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.scrollIntoView = () => {};
  seedSeoDb();
  toast.success.mockReset();
  toast.error.mockReset();
  db.tables.marketing_work_items[0].payload = {
    department: "seo",
    seo_plan: plan,
    seo_research: { competitors: ["מתחרה א"], keyword_seeds: ["ביטוי זרע"] },
  };
  Object.assign(db.tables, {
    ahrefs_reports: [
      { id: "r1", tenant_id: "tenant-1", client_id: "client-1" },
      { id: "r2", tenant_id: "tenant-1", client_id: "client-1" },
      { id: "r3", tenant_id: "tenant-2", client_id: "client-1" },
    ],
    rank_tracking_projects: [
      {
        id: "p1",
        tenant_id: "tenant-1",
        client_id: "client-1",
        is_active: true,
      },
      {
        id: "p2",
        tenant_id: "tenant-2",
        client_id: "client-1",
        is_active: true,
      },
    ],
    rank_tracking_keywords: [
      { id: "k1", project_id: "p1", is_active: true },
      { id: "k2", project_id: "p1", is_active: true },
      { id: "k3", project_id: "p2", is_active: true },
    ],
  });
});

/** Render the screen for one client filter. */
function renderScreen(clientFilter: string = "client-1") {
  return render(
    <SeoGeoDepartment clientFilter={clientFilter} tenantId="tenant-1" />,
    {
      wrapper: createTestQueryHarness().wrapper,
    },
  );
}

/** Every query on a tenant table filtered by tenant-1. */
function expectTenantScoped() {
  const scoped = [
    "marketing_work_items",
    "ahrefs_reports",
    "rank_tracking_projects",
  ];
  for (const call of db.calls.filter((entry) => scoped.includes(entry.table))) {
    if (!call.ops.some((op) => op.startsWith("update"))) {
      expect(call.ops).toContain("eq tenant_id=tenant-1");
    }
  }
}

describe("SEO/GEO department", () => {
  test("shows the plan tabs, the live signals of the open tenant and the intake research", async () => {
    const user = userEvent.setup();
    renderScreen();
    await user.click(await screen.findByRole("tab", { name: "אסטרטגיה" }));
    await user.click(
      await screen.findByRole("tab", { name: "אסטרטגיה ו-GEO" }),
    );
    expect(await screen.findByText("להוביל בחיפוש")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByText("דוחות Ahrefs").nextSibling).toHaveTextContent(
        "2",
      ),
    );
    expect(screen.getByText("ביטויים במעקב").nextSibling).toHaveTextContent(
      "2",
    );
    expect(screen.getByText("פרויקטי דירוג").nextSibling).toHaveTextContent(
      "1",
    );
    expect(screen.getByText("ביטוי זרע")).toBeInTheDocument();
    expect(screen.getByText(/מתחרה א/)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "אשכולות (1)" }));
    expect(await screen.findByText("אבטחת מידע")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "תוכן (1)" }));
    expect(await screen.findByText("מדריך SOC")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "GEO" }));
    expect(await screen.findByText("ויקיפדיה")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "טכני" }));
    expect(await screen.findByText("פעולה: דחיסה")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "ניהול PBN ומאמרים" }));
    expect(
      await screen.findByText("PBN studio of tenant-1"),
    ).toBeInTheDocument();
    expectTenantScoped();
  });

  test.each([
    [
      {
        data: { data_sources: { ahrefs_reports: 4, tracked_keywords: 9 } },
        error: null,
      },
      "success",
    ],
    [{ data: null, error: new Error("אין מפתח מודל") }, "error"],
    [{ data: { error: "שגיאת שרת" }, error: null }, "error"],
  ] as const)("the AI dialog builds a plan (%#)", async (reply, outcome) => {
    db.invoke.mockResolvedValue(reply);
    const user = userEvent.setup();
    renderScreen();
    await user.click(
      await screen.findByRole("button", { name: "כרמן תבנה הכול" }),
    );
    const dialog = await screen.findByRole("dialog");
    const build = within(dialog).getByRole("button", {
      name: "בני אסטרטגיה ותוכנית מלאה",
    });
    expect(build).toBeDisabled();
    await user.click(
      within(dialog).getByRole("button", { name: /מילוי ושיפור/ }),
    );
    await user.type(within(dialog).getByRole("textbox"), "סמכות בתחום");
    await user.click(build);
    await waitFor(() => expect(toast[outcome]).toHaveBeenCalled());
    expect(db.invoke).toHaveBeenCalledWith("marketing-seo-plan", {
      body: {
        item_id: "item-1",
        prompt: "סמכות בתחום",
        mode: "fill",
        horizon_months: 3,
      },
    });
    const payload = db.tables.marketing_work_items[0].payload as Record<
      string,
      unknown
    >;
    expect(payload.seo_horizon_months).toBe(
      outcome === "success" ? 3 : undefined,
    );
    expect([
      ...toast.success.mock.calls,
      ...toast.error.mock.calls,
    ]).toMatchSnapshot();
    expectTenantScoped();
  });

  test("a project without a plan offers to build one, with improve mode disabled", async () => {
    db.tables.marketing_work_items[0].payload = { department: "seo" };
    const user = userEvent.setup();
    renderScreen();
    await user.click(await screen.findByRole("tab", { name: "אסטרטגיה" }));
    expect(await screen.findByText("אין תוכנית עדיין")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "בני תוכנית" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: /מילוי ושיפור/ }),
    ).toBeDisabled();
    expect(within(dialog).getByText("מה המטרה?")).toBeInTheDocument();
  });

  test("all clients lists projects but asks for one client before opening one", async () => {
    renderScreen(ALL_CLIENTS_FILTER);
    expect(await screen.findByText(/בחר לקוח ספציפי/)).toBeInTheDocument();
    expect(screen.getAllByText("0", { selector: "div.text-lg" })).toHaveLength(
      3,
    );
    expectTenantScoped();
  });

  test("an empty tenant shows the empty list", async () => {
    db.tables.marketing_work_items.length = 0;
    renderScreen();
    expect(await screen.findByText("אין תוכניות עדיין")).toBeInTheDocument();
    expect(screen.getByText("בחר תוכנית או פתח חדשה")).toBeInTheDocument();
  });
});
