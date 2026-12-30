import { render, screen } from "@testing-library/react";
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

  it("shows every part open at once, with the short summary as a list", async () => {
    openSharedPage(ANSWER);

    expect(await screen.findByText("החלטה ראשונה")).toHaveProperty(
      "tagName",
      "LI",
    );
    expect(screen.getByText("משימה לדוגמה")).toBeInTheDocument();
    expect(screen.getByText("הסיכום המלא")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("shows the transcript only when the link shares it", async () => {
    openSharedPage({ ...ANSWER, transcript: "דובר: שלום" });

    expect(await screen.findByText("דובר: שלום")).toBeInTheDocument();
  });

  it("leaves out the short summary and transcript cards when there are none", async () => {
    openSharedPage({ ...ANSWER, summary_short: null });

    expect(await screen.findByText("הסיכום המלא")).toBeInTheDocument();
    expect(screen.queryByText("סיכום קצר")).not.toBeInTheDocument();
    expect(screen.queryByText("תמלול")).not.toBeInTheDocument();
  });
});
