import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import type { SharedMeetingSummary as SummaryAnswer } from "../../supabase/functions/_shared/meeting-summary/share-types.ts";
import SharedMeetingSummary from "./SharedMeetingSummary";

const invoke = vi.hoisted(() => vi.fn());

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke } },
}));

const ANSWER: SummaryAnswer = {
  meeting_topic: "פגישת דוגמה",
  client_name: "לקוח לדוגמה",
  start_time: "2026-12-29T08:00:00Z",
  summary_short: "*החלטות:*\n• החלטה ראשונה\n• החלטה שנייה",
  summary_md: "## רקע\n\nהסיכום המלא",
  transcript: null,
  tasks: [
    {
      id: "task-1",
      title: "משימה לדוגמה",
      owner: null,
      due_date: null,
      due_text: null,
      source: "summary",
      done: false,
    },
  ],
};

function openSharedPage(answer: SummaryAnswer) {
  invoke.mockResolvedValue({ data: answer, error: null });

  render(
    withTestQuery(
      <MemoryRouter initialEntries={["/shared/summary/token"]}>
        <Routes>
          <Route
            path="/shared/summary/:shareToken"
            element={<SharedMeetingSummary />}
          />
        </Routes>
      </MemoryRouter>,
    ),
  );
}

describe("SharedMeetingSummary", () => {
  beforeEach(() => {
    invoke.mockReset();
  });

  it("opens on the short summary as a list and moves between the tabs", async () => {
    const user = userEvent.setup();
    openSharedPage(ANSWER);

    expect(await screen.findByText("החלטה ראשונה")).toHaveProperty(
      "tagName",
      "LI",
    );

    await user.click(screen.getByRole("tab", { name: "סיכום מלא" }));
    expect(screen.getByText("הסיכום המלא")).toBeInTheDocument();
    expect(screen.queryByText("החלטה ראשונה")).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "משימות (1)" }));
    expect(screen.getByText("משימה לדוגמה")).toBeInTheDocument();
  });

  it("has a transcript tab only when the link shares it", async () => {
    const user = userEvent.setup();
    openSharedPage({ ...ANSWER, transcript: "דובר: שלום" });

    await user.click(await screen.findByRole("tab", { name: "תמלול" }));

    expect(screen.getByText("דובר: שלום")).toBeInTheDocument();
  });

  it("opens on the full summary when there is no short one", async () => {
    openSharedPage({ ...ANSWER, summary_short: null });

    expect(await screen.findByText("הסיכום המלא")).toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "סיכום קצר" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("tab", { name: "תמלול" }),
    ).not.toBeInTheDocument();
  });
});
