import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { assertEquals } from "jsr:@std/assert@1";
import { applyMeetingDetailsFromSummary } from "./apply.ts";

const RECORDING = {
  id: "rec-1",
  meeting_id: "meet-1",
  meeting_topic: "Teams",
  topic_set_manually: true,
  start_time: null,
  client_id: null,
  lead_id: null,
  campaigner_ids: ["t-1", "t-2"],
  summary_scope: "campaigner",
};

/** Runs the summary step over HTTP fakes and returns the update requests it sent. */
async function updatesFor(
  recording: typeof RECORDING | Record<string, unknown>,
  guessedCampaignerIds?: Array<string>,
): Promise<Array<URLSearchParams>> {
  const updates: Array<URLSearchParams> = [];
  function answer(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const url = new URL(String(input));
    if (url.hostname === "openrouter.ai") {
      const content = '{"title": "היכרות", "client_id": "c-1"}';
      return Promise.resolve(
        Response.json({ choices: [{ message: { content } }] }),
      );
    }
    if (init?.method === "PATCH") {
      updates.push(url.searchParams);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return Promise.resolve(
      Response.json(
        url.pathname.endsWith("/clients")
          ? [{ id: "c-1", name: "בילבי", agency_id: "a-1" }]
          : [recording],
      ),
    );
  }
  const realFetch = globalThis.fetch;
  globalThis.fetch = answer;
  try {
    await applyMeetingDetailsFromSummary(
      createClient("https://db.test", "key", { global: { fetch: answer } }),
      {
        tenantId: "tenant-1",
        recordingId: "rec-1",
        summary: "פגישה עם בילבי",
        keys: { openRouterKey: "or-key" },
        policy: {
          assignClient: true,
          renameMeeting: true,
          guessedCampaignerIds,
        },
      },
    );
  } finally {
    globalThis.fetch = realFetch;
  }
  return updates;
}

Deno.test(
  "a client replaces a guessed team only where that team still stands",
  async () => {
    const [update] = await updatesFor(RECORDING, ["t-2", "t-1"]);
    assertEquals(update.get("tenant_id"), "eq.tenant-1");
    assertEquals(update.get("campaigner_ids"), "eq.{t-1,t-2}");
  },
);

Deno.test(
  "a client on a recording without a team is written without a team filter",
  async () => {
    const [update] = await updatesFor({
      ...RECORDING,
      campaigner_ids: [],
      summary_scope: "agency",
    });
    assertEquals(update.get("client_id"), "is.null");
    assertEquals(update.get("campaigner_ids"), null);
  },
);
