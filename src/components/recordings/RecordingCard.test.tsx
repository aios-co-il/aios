import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { isUnassigned } from "./card/recordingFacts";
import { RecordingCard, type FeedRecording } from "./RecordingCard";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => ({
        createSignedUrl: (path: string) =>
          Promise.resolve({ data: { signedUrl: `https://signed/${path}` } }),
      }),
    },
  },
}));
vi.mock("./useMeetingFrame", () => ({ useMeetingFrame: () => () => {} }));
vi.mock("@/hooks/useCarmenIdentity", () => ({
  useCarmenIdentity: () => ({ orgName: "Org" }),
}));
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (path: string) => `/acme${path}` }),
}));
vi.mock("@/hooks/useAssignableLeads", () => ({
  useAssignableLeads: (search: string) => ({
    data: [
      { id: "l1", contact_name: "דנה", company_name: "אקמי", phone: null },
      { id: "l2", contact_name: null, company_name: "בטא", phone: "050" },
    ].filter((lead) =>
      `${lead.contact_name} ${lead.company_name}`.includes(search),
    ),
    isFetching: false,
    isError: false,
  }),
}));

const rec: FeedRecording = {
  id: "r1",
  meeting_topic: "פגישת היכרות",
  start_time: null,
  duration: 125,
  source: "zoom",
  recording_type: "video",
  file_path: null,
  recording_url: null,
  thumbnail_path: null,
  folder_id: null,
  client_id: "c1",
  lead_id: null,
  transcription: "text",
  transcription_status: null,
  summary_md: null,
  summary_file_url: null,
  suggested_client_id: null,
  campaigner_ids: null,
  clients: { name: "לקוח" },
};

function renderCard(overrides: Partial<Parameters<typeof RecordingCard>[0]>) {
  const props = {
    rec,
    clients: [{ id: "c1", name: "לקוח" }],
    campaigners: [],
    agencies: [],
    folders: [],
    onOpenTranscript: vi.fn(),
    onOpenSummary: vi.fn(),
    onCreateSummary: vi.fn(),
    onShare: vi.fn(),
    onAssignTarget: vi.fn(),
    onMoveToFolder: vi.fn(),
    onRename: vi.fn(() => Promise.resolve()),
    onDelete: vi.fn(),
    ...overrides,
  };
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>
        <RecordingCard {...props} />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return props;
}

test("isUnassigned: a client, lead, team, agency or folder each takes a recording off the list", () => {
  const free = { ...rec, client_id: null };
  expect(isUnassigned(free)).toBe(true);
  for (const owner of [
    { client_id: "c1" },
    { lead_id: "l1" },
    { campaigner_ids: ["p1"] },
    { agency_id: "a1" },
    { folder_id: "f1" },
  ]) {
    expect(isUnassigned({ ...free, ...owner })).toBe(false);
  }
});

describe("RecordingCard", () => {
  test("shows duration, transcription, the client link in the tenant path and summarize", () => {
    renderCard({});
    expect(screen.getByText("2:05 ש׳")).toBeTruthy();
    expect(screen.getByText("תומלל")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "לקוח" }).getAttribute("href"),
    ).toBe("/acme/clients?clientId=c1&tab=recordings");
    expect(screen.getByRole("button", { name: "סכם" })).toBeTruthy();
  });

  test("says when the last requested summary never arrived, until a newer one lands", () => {
    const failed = { ...rec, summary_failed_at: "2026-12-22T09:00:00Z" };
    renderCard({
      rec: {
        ...rec,
        _group: [
          failed,
          { ...rec, summary_generated_at: "2026-12-22T08:00:00Z" },
        ],
      },
    });
    expect(screen.getByText(/הסיכום האחרון שביקשת לא התקבל/)).toBeTruthy();
    cleanup();
    renderCard({
      rec: { ...failed, summary_generated_at: "2026-12-22T09:05:00Z" },
    });
    expect(screen.queryByText(/הסיכום האחרון שביקשת לא התקבל/)).toBeNull();
  });

  test("rename trims the new name and closes after saving", async () => {
    const props = renderCard({});
    await userEvent.click(screen.getByRole("button", { name: "" }));
    await userEvent.click(await screen.findByText("שנה שם"));
    const input = await screen.findByPlaceholderText("שם ההקלטה");
    await userEvent.clear(input);
    await userEvent.type(input, "  שם חדש  {Enter}");
    await waitFor(() =>
      expect(props.onRename).toHaveBeenCalledWith(rec, "שם חדש"),
    );
    await waitFor(() =>
      expect(screen.queryByPlaceholderText("שם ההקלטה")).toBeNull(),
    );
  });

  test("delete asks first, then hands the recording to the parent", async () => {
    const props = renderCard({});
    await userEvent.click(screen.getByRole("button", { name: "" }));
    await userEvent.click(await screen.findByText("מחק הקלטה"));
    expect(props.onDelete).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: "מחק" }));
    expect(props.onDelete).toHaveBeenCalledWith(rec);
  });

  test("assigns to a lead found by its company and links an assigned lead", async () => {
    const props = renderCard({});
    await userEvent.click(screen.getByRole("button", { name: "" }));
    await userEvent.click(await screen.findByText("ניהול שיוך"));
    await userEvent.click(await screen.findByRole("tab", { name: "לידים" }));
    await userEvent.type(screen.getByPlaceholderText(/חיפוש לידים/), "אקמי");
    expect(screen.queryByText("בטא")).toBeNull();
    await userEvent.click(screen.getByText("דנה"));
    await userEvent.click(screen.getByRole("button", { name: "שמור שיוך" }));
    expect(props.onAssignTarget).toHaveBeenCalledWith(rec, {
      type: "lead",
      ids: ["l1"],
    });
    cleanup();

    renderCard({
      rec: {
        ...rec,
        client_id: null,
        clients: null,
        lead_id: "l1",
        leads: { contact_name: "דנה", company_name: "אקמי" },
      },
    });
    expect(
      screen.getByRole("link", { name: "ליד · דנה" }).getAttribute("href"),
    ).toBe("/acme/leads?leadId=l1");
  });
});
