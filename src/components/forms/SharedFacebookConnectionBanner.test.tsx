import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { SharedFacebookConnectionBanner } from "./SharedFacebookConnectionBanner";

const source = vi.hoisted(() => {
  const state: { row: unknown } = { row: null };
  return state;
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: source.row, error: null }),
        }),
      }),
    }),
  },
}));

describe("shared Facebook source labels", () => {
  it.each([
    { row: "malformed" },
    { row: [] },
    { row: { tenants: 42, settings: { page_name: 42 } } },
  ])(
    "keeps the existing label fallback for malformed source data: $row",
    async ({ row }) => {
      source.row = row;
      render(
        withTestQuery(
          <SharedFacebookConnectionBanner
            integration={{ id: "mirror", shared_from_integration_id: "source" }}
          />,
        ),
      );

      expect(await screen.findByText("ארגון אחר")).toBeInTheDocument();
    },
  );

  it("shows the source tenant and page when both are text", async () => {
    source.row = {
      tenants: { name: "Agency" },
      settings: { page_name: "Page" },
    };
    render(
      withTestQuery(
        <SharedFacebookConnectionBanner
          integration={{ id: "mirror", shared_from_integration_id: "source" }}
        />,
      ),
    );

    expect(await screen.findByText("Agency")).toBeInTheDocument();
    expect(screen.getByText(/Page/)).toBeInTheDocument();
  });
});
