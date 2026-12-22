import { assertEquals } from "jsr:@std/assert@1";

import { serviceClient } from "../supabase-clients.ts";
import {
  external,
  recordNetwork,
  rest,
  Status,
} from "../webhook-snapshot/recorded-network.test-fixture.ts";
import { saveSummaryForTarget } from "./save-for-target.ts";

const TENANT = "11111111-1111-4111-8111-111111111111";
const RECORDING = "55555555-5555-4555-8555-555555555555";
const ENV: Record<string, string> = {
  SUPABASE_URL: "http://supabase.test",
  SUPABASE_SERVICE_ROLE_KEY: "service-key",
};

/** What one save did: the names it wrote, its naming-model calls and its previous-summary reads. */
type SaveTrace = {
  names: Array<unknown>;
  modelCalls: number;
  lookups: Array<string>;
};

/** Saves a summary on a recording whose previous-summary read gives `previous`. */
async function save(previous: unknown): Promise<SaveTrace> {
  const envBefore = Object.keys(ENV).map(
    (key) => [key, Deno.env.get(key)] as const,
  );
  for (const [key, value] of Object.entries(ENV)) {
    Deno.env.set(key, value);
  }
  const network = recordNetwork([
    rest("GET", "zoom_recordings", (call: { url: string }) =>
      call.url.includes("select=summary_generated_at")
        ? previous
        : [
            {
              id: RECORDING,
              meeting_id: "meeting-1",
              meeting_topic: "פגישה פנימית",
              topic_set_manually: false,
              start_time: null,
              client_id: null,
              lead_id: null,
              campaigner_ids: null,
              summary_scope: "agency",
            },
          ],
    ),
    rest("GET", "clients", []),
    rest("GET", "carmen_brain_connections", [{ id: "connection-1" }]),
    external("/rpc/carmen_brain_secret_get", "openrouter-key"),
    external("openrouter.ai", {
      choices: [{ message: { content: '{"title":"שם מהמודל"}' } }],
    }),
    external("/storage/v1/", { Key: "x.docx", signedURL: "/x.docx" }),
  ]);

  try {
    await saveSummaryForTarget(serviceClient(), {
      tenant_id: TENANT,
      target_type: "agency",
      target_id: "agency-1",
      target_name: "Acme",
      summary: "## סיכום",
      recording_id: RECORDING,
      extras: null,
    });
  } finally {
    network.restore();
    for (const [key, value] of envBefore) {
      if (value === undefined) {
        Deno.env.delete(key);
      } else {
        Deno.env.set(key, value);
      }
    }
  }

  const { calls } = network;
  return {
    names: calls
      .filter((call) => call.method === "PATCH")
      .map((call) => (call.body as { meeting_topic?: string }).meeting_topic)
      .filter((name) => name !== undefined),
    modelCalls: calls.filter((call) => call.url.includes("openrouter.ai"))
      .length,
    lookups: calls
      .map((call) => call.url)
      .filter((url) => url.includes("select=summary_generated_at")),
  };
}

Deno.test("a first summary names the meeting", async () => {
  const { names, modelCalls, lookups } = await save([
    { summary_generated_at: null },
  ]);

  assertEquals(names, ["שם מהמודל"]);
  assertEquals(modelCalls, 1);
  assertEquals(lookups.length, 1);
  assertEquals(lookups[0].includes(`tenant_id=eq.${TENANT}`), true);
});

Deno.test("a re-summary keeps the meeting's name", async () => {
  const { names, modelCalls } = await save([
    { summary_generated_at: "2026-12-22T11:26:13Z" },
  ]);

  assertEquals(names, []);
  assertEquals(modelCalls, 0);
});

Deno.test("a failed previous-summary read keeps the name", async () => {
  const { names } = await save(new Status(500, { message: "down" }));

  assertEquals(names, []);
});
