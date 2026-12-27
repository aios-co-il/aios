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
const AGENT_ROWS =
  "(meeting_id.like.manual_agent_*,meeting_id.like.manual_kept_*)";
const direct = { surface: "agent_direct" };

/** Storage that accepts every write and shows the recording's row in this state. */
function storage(transcriptionStatus: string) {
  return (request: Request) =>
    request.method === "GET"
      ? [{ transcription_status: transcriptionStatus }]
      : { Key: "k", Id: "i" };
}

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
    "transcribes a WhatsApp recording, then drops its file and leaves it out of the recordings",
    async () => {
      const f = executorClient(storage("completed"), 200, direct);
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
      assertEquals(row.meeting_id, `manual_agent_${result.recording_id}`);
      assertEquals(started, ["/functions/v1/transcribe-recording"]);
      assertEquals(f.calls[3].method, "DELETE");
      assertEquals(f.calls[3].body, {
        prefixes: [`t1/agent/${result.recording_id}.ogg`],
      });
      assertEquals(f.calls[4].body, { file_path: null, file_size: null });
      const update = new URL(f.calls[4].url).searchParams;
      assertEquals(
        [update.get("tenant_id"), update.get("id")],
        ["eq.t1", `eq.${result.recording_id}`],
      );
    },
  );

  await t.step(
    "leaves the file when no transcript reached the row",
    async () => {
      for (const status of ["processing", "failed"]) {
        const f = executorClient(storage(status), 200, direct);
        const p = ports();

        await withGlobalFetch(
          () => ({}),
          async () => {
            await executeTranscribeRecording(
              { message_id: "m1" },
              f.context,
              p.fake,
            );
            await Promise.all(p.work);
          },
        );

        assertEquals(
          f.calls.some((call) => call.method === "DELETE"),
          false,
        );
      }
    },
  );

  await t.step("keeps the recording and its file when asked to", async () => {
    const f = executorClient(() => ({ Key: "k", Id: "i" }), 200, direct);
    const p = ports();

    const result = await withGlobalFetch(
      () => ({}),
      async () => {
        const answer = await executeTranscribeRecording(
          { message_id: "m1", keep: true },
          f.context,
          p.fake,
        );
        await Promise.all(p.work);
        return answer;
      },
    );

    const row = f.calls[1].body as Record<string, unknown>;
    assertEquals(row.meeting_id, `manual_kept_${result.recording_id}`);
    assertEquals(f.calls.length, 2);
  });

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
        [query.get("tenant_id"), query.get("id"), query.get("or")],
        ["eq.t1", `eq.${recordingId}`, AGENT_ROWS],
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
