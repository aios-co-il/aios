import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { LeadFiltersDialog, type FilterState } from "./LeadFiltersDialog";

// The insert answers the new preset's id; the update succeeds.
vi.mock("@/integrations/supabase/client", () => {
  const single = () =>
    Promise.resolve({ data: { id: "preset-new" }, error: null });
  const insert = () => ({ select: () => ({ single }) });
  const update = () => ({ eq: () => Promise.resolve({ error: null }) });
  return { supabase: { from: () => ({ insert, update }) } };
});
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));
vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ userId: "u1" }),
}));

const filters: FilterState = {
  searchQuery: "",
  salesPersonIds: [],
  stageIds: ["new"],
  stageFilterMode: "show",
  responseStatus: [],
  responseStatusFilterMode: "show",
  tagIds: [],
  startDate: undefined,
  endDate: undefined,
  dateField: "created_at",
  followUpToday: false,
  followUpOverdue: false,
  showNotRelevant: false,
};

function presetsInvalidated(client: QueryClient) {
  const spy = vi.spyOn(client, "invalidateQueries");
  return () =>
    expect(spy).toHaveBeenCalledWith({
      queryKey: ["lead-filter-presets", "t1"],
    });
}

describe("LeadFiltersDialog save as preset", () => {
  test("applies the filters as the saved preset, so the page selects its tab", async () => {
    const onApply = vi.fn();
    const client = new QueryClient();
    const expectInvalidated = presetsInvalidated(client);
    render(
      <QueryClientProvider client={client}>
        <LeadFiltersDialog
          open
          onOpenChange={vi.fn()}
          currentFilters={filters}
          onApply={onApply}
          salesPeople={[]}
          pipelineStages={[{ id: "new", label: "חדש" }]}
          leadStatuses={[]}
          allTags={[]}
        />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "שמור כפריסט" }));
    await userEvent.type(screen.getByLabelText("שם הפריסט"), "חדשים{Enter}");

    await waitFor(() =>
      expect(onApply).toHaveBeenCalledWith(
        expect.objectContaining({ stageIds: ["new"] }),
        "preset-new",
      ),
    );
    expectInvalidated();
  });

  test("updating the edited preset refreshes the tenant's presets and closes", async () => {
    const onOpenChange = vi.fn();
    const onPresetUpdated = vi.fn();
    const client = new QueryClient();
    const expectInvalidated = presetsInvalidated(client);
    render(
      <QueryClientProvider client={client}>
        <LeadFiltersDialog
          open
          onOpenChange={onOpenChange}
          currentFilters={filters}
          onApply={vi.fn()}
          salesPeople={[]}
          pipelineStages={[{ id: "new", label: "חדש" }]}
          leadStatuses={[]}
          allTags={[]}
          editingPreset={{ id: "preset-1", name: "חדשים" }}
          onPresetUpdated={onPresetUpdated}
        />
      </QueryClientProvider>,
    );

    await userEvent.click(screen.getByRole("button", { name: "עדכן פריסט" }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onPresetUpdated).toHaveBeenCalled();
    expectInvalidated();
  });
});
