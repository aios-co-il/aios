import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LeadsChatView } from "./LeadsChatView";

const calls = vi.hoisted(() => ({ archived: [] as Array<Array<string>> }));

vi.mock("@/lib/leadArchive", () => ({
  archiveLeads: (ids: Array<string>) => {
    calls.archived.push(ids);
    return Promise.resolve();
  },
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: "t1" }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/chat/ChatView", () => ({ default: () => null }));
vi.mock("@/components/forms/EditLeadDialog", () => ({
  EditLeadDialog: () => null,
}));
vi.mock("@/components/forms/AddTaskForm", () => ({ default: () => null }));
vi.mock("@/components/forms/ManagePipelineStagesDialog", () => ({
  ManagePipelineStagesDialog: () => null,
}));
vi.mock("@/components/forms/ManageLeadStatusesDialog", () => ({
  ManageLeadStatusesDialog: () => null,
}));
vi.mock("@/components/leads/LeadTagSelector", () => ({
  LeadTagSelector: () => null,
  LeadTagBadges: () => null,
  LeadTagBadgesEditable: () => null,
}));
vi.mock("@/components/leads/FollowUpDatePicker", () => ({
  FollowUpDatePicker: () => null,
}));

const leads = [
  { id: "L1", contact_name: "דנה", phone: "0501234567", status: "new" },
  { id: "L2", contact_name: "Avi", company_name: "Acme", status: "new" },
  { id: "L3", contact_name: "רון", status: "new" },
];

function renderView(searchQuery = "") {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <LeadsChatView
          leads={leads}
          pipelineStages={[
            {
              id: "new",
              label: "חדש",
              color: "",
              bgClass: "",
              borderColor: "",
              hexColor: "#f00",
            },
          ]}
          leadStatuses={[]}
          allTags={[]}
          leadsTagsMap={{}}
          onStatusChange={vi.fn()}
          onResponseStatusChange={vi.fn()}
          isCompanyNameVisible
          searchQuery={searchQuery}
        />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return invalidate;
}

function invalidatedKeys(spy: ReturnType<typeof renderView>) {
  return spy.mock.calls.map(([arg]) => (arg as { queryKey: unknown }).queryKey);
}

afterEach(() => {
  calls.archived.length = 0;
  vi.restoreAllMocks();
});

describe("LeadsChatView", () => {
  test("lists the leads matching the search and opens the first lead", () => {
    renderView("acme");
    expect(screen.getByText("1 לידים")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "דנה" })).toBeTruthy();
  });

  test("archiving the open lead refreshes the tenant's lead lists and opens the next lead", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const invalidate = renderView();

    await userEvent.click(screen.getByTitle("העבר לארכיון"));

    await waitFor(() => expect(calls.archived).toEqual([["L1"]]));
    expect(invalidatedKeys(invalidate)).toEqual([
      ["leads-table", "t1"],
      ["leads-kanban", "t1"],
      ["leads-count", "t1"],
      ["leads-archive", "t1"],
    ]);
    expect(screen.getByRole("heading", { name: "Avi" })).toBeTruthy();
  });

  test("bulk archive sends only the checked leads", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const invalidate = renderView();

    await userEvent.click(screen.getByTitle("בחירה מרובה"));
    const list = screen.getByText("3 לידים").parentElement?.parentElement;
    const rows = within(list as HTMLElement).getAllByRole("checkbox");
    await userEvent.click(rows[1]);
    await userEvent.click(rows[2]);
    await userEvent.click(screen.getByRole("button", { name: "לארכיון" }));

    await waitFor(() => expect(calls.archived).toEqual([["L2", "L3"]]));
    expect(invalidatedKeys(invalidate)).toContainEqual(["leads-archive", "t1"]);
  });
});
