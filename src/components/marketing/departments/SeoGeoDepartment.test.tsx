import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { SeoGeoDepartment } from "./SeoGeoDepartment";
import { ALL_CLIENTS_FILTER } from "../clientFilter";
import { seedSeoDb, seoDb as db } from "./SeoGeoDepartment.test-fixture";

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

beforeEach(() => {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.scrollIntoView = () => {};
  seedSeoDb();
});

/** Render the screen for client-1. */
function renderScreen() {
  return render(
    <SeoGeoDepartment clientFilter="client-1" tenantId="tenant-1" />,
    {
      wrapper: createTestQueryHarness().wrapper,
    },
  );
}

test("a project of the open client gets its program settings and its client's sites", async () => {
  renderScreen();
  // The program query has settled once the auto-approve switch is enabled.
  await waitFor(() => expect(screen.getByRole("switch")).toBeEnabled());
  expect(
    screen.queryByText("שייכו את הפרויקט ללקוח כדי להגדיר תוכנית"),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText("הפרויקט הזה שייך ללקוח אחר"),
  ).not.toBeInTheDocument();

  fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
  expect(
    await screen.findByRole("option", { name: "הבלוג של לקוח 1" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("option", { name: "הבלוג של לקוח 2" }),
  ).not.toBeInTheDocument();
});

test("a project's existing program shows the site it publishes to", async () => {
  db.tables.seo_geo_programs.push({
    id: "program-1",
    tenant_id: "tenant-1",
    client_id: "client-1",
    work_item_id: "item-1",
    wordpress_site_id: "site-1",
    auto_approve: false,
  });
  renderScreen();
  await waitFor(() => expect(screen.getByRole("switch")).toBeEnabled());
  await waitFor(() =>
    expect(screen.getByRole("combobox")).toHaveTextContent("הבלוג של לקוח 1"),
  );
});

describe("validated SEO strategy rendering", () => {
  test("shows an items-query failure instead of the empty state", async () => {
    db.errors.marketing_work_items = new Error("Items query unavailable");
    renderScreen();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Items query unavailable",
    );
    expect(screen.queryByText("אין תוכניות עדיין")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /קידום האתר/ }),
    ).not.toBeInTheDocument();
  });

  test.each([false, true])(
    "isolates malformed rows in all-clients queries (all invalid: %s)",
    async (allInvalid) => {
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      db.tables.marketing_work_items.push({
        id: "broken-item",
        tenant_id: "tenant-1",
        client_id: "client-2",
        title: "Broken project",
        status: "active",
        current_stage_id: null,
        payload: {
          department: "seo",
          seo_plan: { strategy: { objective: 7 } },
        },
      });
      if (allInvalid) {
        db.tables.marketing_work_items.shift();
      }
      render(
        <SeoGeoDepartment
          clientFilter={ALL_CLIENTS_FILTER}
          tenantId="tenant-1"
        />,
        { wrapper: createTestQueryHarness().wrapper },
      );
      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("Broken project");
      expect(alert).toHaveTextContent("broken-item");
      expect(screen.queryByText("אין תוכניות עדיין")).not.toBeInTheDocument();
      if (!allInvalid) {
        expect(
          await screen.findByRole("button", { name: /קידום האתר/ }),
        ).toBeInTheDocument();
      }
      expect(log).toHaveBeenCalledWith(
        "Invalid SEO project",
        "broken-item",
        expect.any(Error),
      );
      log.mockRestore();
    },
  );

  test("renders only named strategy fields when stored metadata contains an object", async () => {
    db.tables.marketing_work_items[0].payload = {
      department: "seo",
      seo_plan: {
        strategy: { objective: "Known objective", provider: { model: "x" } },
        contentPlan: [{ title: "Article" }],
      },
    };
    renderScreen();
    const strategy = await screen.findByRole("tab", {
      name: "אסטרטגיה",
    });
    fireEvent.mouseDown(strategy, { button: 0, ctrlKey: false });
    const tab = await screen.findByRole("tab", { name: "אסטרטגיה ו-GEO" });
    fireEvent.mouseDown(tab, { button: 0, ctrlKey: false });
    expect(await screen.findByText("Known objective")).toBeInTheDocument();
    expect(screen.queryByText("provider")).not.toBeInTheDocument();
  });
});
