import { assertEquals } from "jsr:@std/assert@1";
import { meetingSummaryJobFromMetadata } from "../meeting-summary/job.ts";
import { assignRecordingScope } from "./assign-scope.ts";
import type { RecordingRow } from "./types.ts";

const TABLES: Record<string, Array<Record<string, unknown>>> = {
  clients: [{ id: "c-ski", name: "ספורט חורף", email: null }],
  campaigners: [
    { id: "t-1", full_name: "דנה", email: null },
    { id: "t-2", full_name: "חן", email: null },
  ],
  agencies: [{ id: "agency-1" }],
};

/** Answers every read from TABLES; writes succeed. */
function fakeAdmin() {
  return {
    from(table: string) {
      const rows = TABLES[table] ?? [];
      const query: Record<string, unknown> = {
        maybeSingle: () => Promise.resolve({ data: rows[0], error: null }),
        then: (resolve: (value: unknown) => unknown) =>
          Promise.resolve({ data: rows, error: null }).then(resolve),
      };
      for (const method of ["select", "update", "eq", "order", "limit"]) {
        query[method] = () => query;
      }
      return query;
    },
  };
}

/** Runs the scope step with the matcher model answering `answer`. */
async function scopeFor(
  answer: Record<string, unknown>,
  campaignerIds: Array<string> = [],
) {
  const realFetch = globalThis.fetch;
  globalThis.fetch = () =>
    Promise.resolve(
      Response.json({
        choices: [{ message: { content: JSON.stringify(answer) } }],
      }),
    );
  try {
    return await assignRecordingScope(fakeAdmin(), {
      recording: { id: "r-1", tenant_id: "tenant-1" } as RecordingRow,
      recordingId: "r-1",
      openaiKey: "test",
      meetingTopic: "Microsoft Teams",
      transcription: "שלום לכולם",
      calendarMatch: null,
      clientId: null,
      leadId: null,
      campaignerIds,
      agencyId: null,
      summaryScope: campaignerIds.length > 0 ? "campaigner" : "auto",
    });
  } finally {
    globalThis.fetch = realFetch;
  }
}

Deno.test("a guessed internal meeting stays open to its client", async () => {
  const scope = await scopeFor({
    match_type: "internal",
    campaigner_ids: ["t-1", "t-2"],
  });
  assertEquals(scope.summaryScope, "campaigner");
  assertEquals(scope.campaignerIds, ["t-1", "t-2"]);
  assertEquals(scope.unrecognized, true);
  assertEquals(scope.guessedCampaignerIds, ["t-1", "t-2"]);
});

Deno.test("a team a person chose is not a guess", async () => {
  const scope = await scopeFor({ match_type: "internal" }, ["t-1"]);
  assertEquals(scope.unrecognized, false);
  assertEquals(scope.guessedCampaignerIds, []);
});

Deno.test("the summary job carries the guessed team", () => {
  const job = {
    purpose: "meeting_summary",
    recording_id: "r-1",
    target_type: "campaigner",
    target_id: "t-1",
    target_name: "דנה",
    tenant_id: "tenant-1",
    assign_client_from_summary: true,
  };
  assertEquals(
    meetingSummaryJobFromMetadata({ ...job, guessed_campaigner_ids: ["t-1"] })
      ?.guessed_campaigner_ids,
    ["t-1"],
  );
  assertEquals(
    "guessed_campaigner_ids" in (meetingSummaryJobFromMetadata(job) ?? {}),
    false,
  );
});
