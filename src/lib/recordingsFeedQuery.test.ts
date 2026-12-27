import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRecordingsFeed } from "./recordingsFeedQuery";

const { answers, filters } = vi.hoisted(() => ({
  answers: [] as Array<{ data: unknown; error: { message: string } | null }>,
  filters: [] as Array<Array<unknown>>,
}));

vi.mock("@/integrations/supabase/client", () => {
  const query = {
    select: () => query,
    eq: () => query,
    not: (...args: Array<unknown>) => {
      filters.push(args);
      return query;
    },
    order: () => Promise.resolve(answers.shift()),
  };
  return { supabase: { from: () => query } };
});

const withoutTranscriptOnly = ["meeting_id", "like", "manual_agent_%"];

describe("fetchRecordingsFeed", () => {
  beforeEach(() => {
    answers.length = 0;
    filters.length = 0;
  });

  it("leaves out recordings an agent only had transcribed", async () => {
    answers.push({ data: [{ id: "r1" }], error: null });

    const { list } = await fetchRecordingsFeed("t1");

    expect(list).toEqual([{ id: "r1" }]);
    expect(filters).toEqual([withoutTranscriptOnly]);
  });

  it("leaves them out of the fallback list too", async () => {
    answers.push({ data: null, error: { message: "embed" } });
    answers.push({ data: [], error: null });

    const { usedFallback } = await fetchRecordingsFeed("t1");

    expect(usedFallback).toBe(true);
    expect(filters).toEqual([withoutTranscriptOnly, withoutTranscriptOnly]);
  });
});
