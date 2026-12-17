import { assertEquals } from "jsr:@std/assert@1";
import { afterEach, beforeEach, describe, it } from "jsr:@std/testing@1/bdd";

import {
  finalizeMeetingBotSession,
  type MeetingBotSession,
} from "./meeting-bot-finalize.ts";
import {
  fakeDb,
  ok,
  type FakeResult,
} from "./meeting-bot/video-storage-db.test-fixture.ts";

const AUDIO_URL = "https://recall.test/audio/mixed.mp3?token=LEAK-ME-NOT";

function session(): MeetingBotSession {
  return {
    id: "session-1",
    tenant_id: "tenant-1",
    client_id: null,
    lead_id: null,
    agency_id: null,
    campaigner_ids: null,
    summary_scope: "auto",
    platform: "zoom",
    meeting_topic: null,
    external_bot_id: "bot-1",
    zoom_recording_id: "rec-1",
    scheduled_start: null,
    joined_at: null,
    ended_at: new Date(Date.now() - 60_000).toISOString(),
    created_by: null,
  };
}

function recallBotWithAudio(): Response {
  return Response.json({
    recordings: [
      {
        media_shortcuts: {
          video_mixed: { data: { download_url: "https://recall.test/v.mp4" } },
          audio_mixed: { data: { download_url: AUDIO_URL } },
          transcript: { status: { code: "failed" } },
        },
      },
    ],
  });
}

function recordingResults(filePath: string | null): Array<FakeResult> {
  const RECORDING = { id: "rec-1", tenant_id: "tenant-1", meeting_id: "bot-1" };
  return [ok(null), ok(RECORDING), ok({ file_path: filePath })];
}

describe("finalizeMeetingBotSession audio_fallback logging", () => {
  const realFetch = globalThis.fetch;
  const realError = console.error.bind(console);
  let pipelineLogs: Array<string>;

  beforeEach(() => {
    Deno.env.delete("MEETING_BOT_RETRANSCRIBE_SCRIBE");
    Deno.env.set("RECALL_API_KEY", "recall-key");
    pipelineLogs = [];
    console.error = (...args: Array<unknown>) => {
      pipelineLogs.push(args.map(String).join(" "));
      realError(...args);
    };
    globalThis.fetch = (input) => {
      const url = String(input instanceof Request ? input.url : input);
      if (
        url.startsWith(AUDIO_URL.split("?")[0]) ||
        url.includes("audio/mixed")
      ) {
        return Promise.reject(
          new TypeError(
            `error sending request for url (${AUDIO_URL}): connection refused`,
          ),
        );
      }
      if (url.includes("/bot/")) {
        return Promise.resolve(recallBotWithAudio());
      }
      return Promise.resolve(new Response(new Blob(["vid"]), { status: 200 }));
    };
  });

  afterEach(() => {
    globalThis.fetch = realFetch;
    console.error = realError;
  });

  it("logs a sanitized fetch outcome when mixed-audio download fails", async () => {
    const { client } = fakeDb({
      zoom_recordings: recordingResults(null),
      "rpc:kick_internal_function": [ok(1)],
    });

    const result = await finalizeMeetingBotSession(client, session());

    assertEquals(result.outcome, "awaiting_video");
    const audioFallback = pipelineLogs.find((line) =>
      line.includes('"step":"audio_fallback"'),
    );
    assertEquals(audioFallback !== undefined, true);
    assertEquals(audioFallback!.includes("LEAK-ME-NOT"), false);
    assertEquals(audioFallback!.includes("fetch_error:"), true);
  });
});
