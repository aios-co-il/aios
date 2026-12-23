import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { TranscriptEngines } from "./TranscriptEngines";

const db = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
  updated: [{ id: "rec-1" }] as Array<{ id: string }>,
  update: vi.fn(),
  invoke: vi.fn(),
  toastError: vi.fn(),
  applied: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: db.toastError },
}));
vi.mock("./OrgEngineSelect", () => ({ OrgEngineSelect: () => null }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: db.invoke },
    from: (table: string) =>
      table === "recording_transcripts"
        ? {
            select: () => ({
              eq: () => ({
                eq: () => Promise.resolve({ data: db.rows, error: null }),
              }),
            }),
          }
        : {
            update: (values: unknown) => ({
              eq: (_: string, tenant: string) => ({
                in: (__: string, ids: Array<string>) => ({
                  select: () => {
                    db.update(values, tenant, ids);
                    return Promise.resolve({ data: db.updated, error: null });
                  },
                }),
              }),
            }),
          },
  },
}));

async function openComparison() {
  const user = userEvent.setup();
  render(
    withTestQuery(
      <TranscriptEngines
        tenantId="t1"
        recordingId="rec-1"
        recordingIds={["rec-1", "rec-2"]}
        transcript="ישן"
        onApplied={db.applied}
      />,
    ),
  );
  await user.click(screen.getByRole("button", { name: "תמלול במנוע אחר" }));
  return user;
}

describe("TranscriptEngines", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.updated = [{ id: "rec-1" }];
    db.rows = [
      {
        engine: "elevenlabs",
        status: "completed",
        transcript: "חדש",
        cost_usd: 0.24,
      },
    ];
    db.invoke.mockResolvedValue({ error: null });
  });

  it("runs the chosen engine on the recording", async () => {
    const user = await openComparison();

    await user.click(await screen.findByRole("button", { name: "תמלל" }));

    expect(db.invoke).toHaveBeenCalledWith("transcribe-recording", {
      body: { recording_id: "rec-1", engine: "openai" },
    });
  });

  it("shows the cost and replaces the transcript on every row of the meeting", async () => {
    const user = await openComparison();
    expect(await screen.findByText("$0.24")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "השתמש בתמלול הזה" }));

    await waitFor(() =>
      expect(db.update).toHaveBeenCalledWith({ transcription: "חדש" }, "t1", [
        "rec-1",
        "rec-2",
      ]),
    );
    expect(db.applied).toHaveBeenCalledWith("חדש");
  });

  it("says so when the user may not change the recording", async () => {
    db.updated = [];
    const user = await openComparison();

    await user.click(
      await screen.findByRole("button", { name: "השתמש בתמלול הזה" }),
    );

    await waitFor(() => expect(db.toastError).toHaveBeenCalled());
  });
});
