import { assertEquals, assertMatch } from "jsr:@std/assert@1";
import {
  executorClient,
  withGlobalFetch,
} from "./executor-client.test-fixture.ts";
import {
  executeTranscribeRecording,
  type TranscribeRecordingPorts,
} from "./transcribe-recording.ts";

const recordingId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const direct = { surface: "agent_direct" };

/** Ports that serve one file of this type and record what was asked of them. */
function ports(contentType = "audio/ogg; codecs=opus") {
  const downloads: Array<string> = [];
  const work: Array<Promise<void>> = [];
  const fake: TranscribeRecordingPorts = {
    messageMediaUrl: (id) =>
      Promise.resolve(
        id === "hidden"
          ? { error: "ההודעה לא נמצאה" }
          : { url: `https://api.example.com/media/${id}` },
      ),
    download: (url) => {
      downloads.push(url);
      return Promise.resolve({
        ok: true,
        status: 200,
        url,
        contentType,
        // The fixture reads request bodies as JSON.
        bytes: new TextEncoder().encode("1"),
      });
    },
    background: (job) => {
      work.push(job);
    },
  };
  return { fake, downloads, work };
}

Deno.test("transcribe_recording", async (t) => {
  await t.step(
    "keeps a WhatsApp recording in the caller's org and starts its transcription",
    async () => {
      const f = executorClient(() => ({ Key: "k", Id: "i" }), 200, direct);
      const p = ports();
      const started: Array<string> = [];

      const result = await withGlobalFetch(
        (url) => started.push(url.pathname),
        async () => {
          const answer = await executeTranscribeRecording(
            { message_id: "m1", title: "שיחה עם לקוח" },
            f.context,
            p.fake,
          );
          await Promise.all(p.work);
          return answer;
        },
      );

      assertEquals(p.downloads, ["https://api.example.com/media/m1"]);
      assertEquals(result.status, "processing");
      assertMatch(
        new URL(f.calls[0].url).pathname,
        /\/object\/recordings\/t1\/agent\/[0-9a-f-]{36}\.ogg$/,
      );
      const row = f.calls[1].body as Record<string, unknown>;
      assertEquals(
        [row.id, row.tenant_id, row.meeting_topic, row.source],
        [result.recording_id, "t1", "שיחה עם לקוח", "manual"],
      );
      assertEquals(started, ["/functions/v1/transcribe-recording"]);
    },
  );

  await t.step(
    "keeps nothing for a hidden message, a page that is not media, or a plain http link",
    async () => {
      const cases = [
        { args: { message_id: "hidden" }, type: "audio/ogg" },
        { args: { url: "https://example.com/page" }, type: "text/html" },
        { args: { url: "http://example.com/a.mp3" }, type: "audio/mpeg" },
      ];
      for (const { args, type } of cases) {
        const f = executorClient([], 200, direct);
        const p = ports(type);

        const result = await executeTranscribeRecording(
          args,
          f.context,
          p.fake,
        );

        assertEquals(result.success, false);
        assertEquals([f.calls.length, p.work.length], [0, 0]);
      }
    },
  );

  await t.step(
    "returns the transcript of this org's recording that the tool created",
    async () => {
      const f = executorClient(
        [
          {
            meeting_topic: "שיחה",
            transcription: "[00:00] דובר 1: שלום",
            transcription_status: "completed",
            transcription_error: null,
          },
        ],
        200,
        direct,
      );

      const result = await executeTranscribeRecording(
        { recording_id: recordingId },
        f.context,
        ports().fake,
      );

      assertEquals(
        [result.status, "transcript" in result && result.transcript],
        ["completed", "[00:00] דובר 1: שלום"],
      );
      const query = new URL(f.calls[0].url).searchParams;
      assertEquals(
        [query.get("tenant_id"), query.get("id"), query.get("meeting_id")],
        ["eq.t1", `eq.${recordingId}`, "like.manual_agent_%"],
      );
    },
  );

  await t.step("a chat surface gets nothing", async () => {
    for (const surface of ["whatsapp", "internal_chat", null]) {
      const f = executorClient([], 200, { surface });
      const p = ports();

      const result = await executeTranscribeRecording(
        { recording_id: recordingId, url: "https://example.com/a.mp3" },
        f.context,
        p.fake,
      );

      assertEquals(result.success, false);
      assertEquals([f.calls.length, p.downloads.length], [0, 0]);
    }
  });
});
