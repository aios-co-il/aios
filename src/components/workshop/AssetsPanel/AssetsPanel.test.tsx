import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AssetsPanel } from "./AssetsPanel";
import type { WorkshopAsset } from "../workshopAssets";

const calls = vi.hoisted(() => ({ log: [] as Array<unknown> }));

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => {
  /** A query chain that records each call and resolves without an error. */
  function chain(table: string) {
    const node: Record<string, unknown> = {
      then: (resolve: (value: { error: null }) => unknown) =>
        resolve({ error: null }),
    };
    for (const method of ["insert", "update", "delete", "eq"]) {
      node[method] = (...args: Array<unknown>) => {
        calls.log.push([table, method, ...args]);
        return node;
      };
    }
    return node;
  }
  return {
    supabase: {
      from: (table: string) => chain(table),
      storage: {
        from: () => ({
          remove: (paths: Array<string>) => {
            calls.log.push(["storage", "remove", paths]);
            return Promise.resolve({ error: null });
          },
        }),
      },
    },
  };
});

/** A workshop asset with the given fields. */
function asset(patch: Partial<WorkshopAsset>): WorkshopAsset {
  return {
    id: "a-1",
    asset_type: "link",
    source: "user",
    title: "נכס",
    url: "https://example.com",
    storage_path: null,
    text: null,
    use_as_reference: false,
    meta: {},
    created_at: "2026-10-26T00:00:00Z",
    ...patch,
  } as WorkshopAsset;
}

/** Renders the panel inside a fresh query client. */
function renderPanel(assets: Array<WorkshopAsset>, loading = false) {
  calls.log.length = 0;
  return render(
    withTestQuery(
      <AssetsPanel
        tenantId="t1"
        projectId="p1"
        clientName="לקוח"
        assets={assets}
        loading={loading}
      />,
    ),
  );
}

describe("AssetsPanel", () => {
  test("an empty project explains what to add, naming the client", () => {
    renderPanel([]);
    expect(screen.getByText(/עוד אין נכסים/)).toBeInTheDocument();
    expect(screen.getByText(/ומה שיש אצל לקוח/)).toBeInTheDocument();
  });

  test("a link is saved as the user's asset, titled by its host", async () => {
    const user = userEvent.setup();
    renderPanel([]);
    await user.click(screen.getByRole("button", { name: "קישור" }));
    await user.type(
      screen.getByPlaceholderText(/אתר, מסמך בריף/),
      "example.com/brief",
    );
    await user.click(screen.getByRole("button", { name: "הוספה" }));
    await waitFor(() => expect(calls.log.length).toBe(1));
    expect(calls.log[0]).toEqual([
      "workshop_assets",
      "insert",
      {
        tenant_id: "t1",
        item_id: "p1",
        source: "user",
        asset_type: "link",
        title: "example.com",
        url: "https://example.com/brief",
      },
    ]);
    expect(screen.queryByPlaceholderText(/אתר, מסמך בריף/)).toBeNull();
  });

  test("a text brief is saved with its title", async () => {
    const user = userEvent.setup();
    renderPanel([]);
    await user.click(screen.getByRole("button", { name: "בריף בטקסט" }));
    expect(screen.getByRole("button", { name: "שמירה" })).toBeDisabled();
    await user.type(screen.getByPlaceholderText("שם הבריף (לא חובה)"), "מותג");
    await user.type(
      screen.getByPlaceholderText(/הדביקי כאן בריף/),
      "  צבעים  ",
    );
    await user.click(screen.getByRole("button", { name: "שמירה" }));
    await waitFor(() => expect(calls.log.length).toBe(1));
    expect(calls.log[0]).toEqual([
      "workshop_assets",
      "insert",
      {
        tenant_id: "t1",
        item_id: "p1",
        source: "user",
        asset_type: "text",
        title: "מותג",
        text: "צבעים",
      },
    ]);
  });

  test("assets show in their sections while loading hides them", () => {
    const { unmount } = renderPanel([asset({})], true);
    expect(screen.queryByText(/עוד אין נכסים/)).toBeNull();
    expect(screen.queryByText("נכס")).toBeNull();
    unmount();
    renderPanel([asset({}), asset({ id: "a-2", title: "שני" })]);
    expect(screen.getByText("נכס")).toBeInTheDocument();
    expect(screen.getByText("שני")).toBeInTheDocument();
    expect(screen.getByText(/\(2\)/)).toBeInTheDocument();
  });
});
