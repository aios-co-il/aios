import { describe, expect, it, vi } from "vitest";
import { supabase } from "@/integrations/supabase/client";
import { syncWooSite } from "./syncWooSite";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

const invoke = vi.mocked(supabase.functions.invoke);

describe("manual WooCommerce sync completion", () => {
  it("rejects an HTTP-success response when the requested site failed", async () => {
    invoke.mockResolvedValue({
      data: {
        success: false,
        sites_processed: 2,
        summaries: [
          { site_id: "other", orders_synced: 3 },
          { site_id: "site", error: "Invalid billing text" },
        ],
      },
      error: null,
    });

    await expect(syncWooSite("site")).rejects.toThrow("Invalid billing text");
    expect(invoke).toHaveBeenCalledWith("sync-woocommerce-data", {
      body: { site_id: "site" },
    });
  });

  it("uses the requested site's counts rather than the first site's counts", async () => {
    const summary = {
      site_id: "site",
      orders_synced: 7,
      products_synced: 2,
      customers_synced: 1,
    };
    invoke.mockResolvedValue({
      data: {
        success: true,
        sites_processed: 2,
        summaries: [{ site_id: "other", orders_synced: 3 }, summary],
      },
      error: null,
    });

    await expect(syncWooSite("site")).resolves.toBe(summary);
  });

  it("rejects missing site results instead of reporting zero-row success", async () => {
    invoke.mockResolvedValue({ data: { sites_processed: 0 }, error: null });

    await expect(syncWooSite("site")).rejects.toThrow(
      "no result for this site",
    );
  });

  it("keeps transport failures as failures", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("Unavailable") });

    await expect(syncWooSite("site")).rejects.toThrow("Unavailable");
  });
});
