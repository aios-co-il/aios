import { assertEquals } from "jsr:@std/assert@1";
import { dispatchMeetingSummary } from "./dispatch.ts";
import type { SummaryDispatch } from "../meeting-summary-cursor.ts";
import { fakeSupabase } from "../testing/fake-supabase.ts";
import type { DbClient } from "../supabase-clients.ts";
import { LONG_TRANSCRIPT_THRESHOLD } from "./long-transcript.ts";

const BASE_ARGS = {
  tenantId: "tenant-1",
  recordingId: "rec-1",
  recordingInfo: "info",
  focusPrompt: "",
  targetType: "client" as const,
  targetId: "client-1",
  targetName: "Client",
};

Deno.test(
  "a long transcript skips Cursor after Claude is not configured",
  async () => {
    const previous = Deno.env.get("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
    Deno.env.delete("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
    let cursorCalls = 0;
    const transcript = "א".repeat(LONG_TRANSCRIPT_THRESHOLD + 1);
    const sb = fakeSupabase({
      zoom_recordings: [
        {
          tenant_id: BASE_ARGS.tenantId,
          id: BASE_ARGS.recordingId,
          transcription: transcript,
        },
      ],
    }) as unknown as DbClient;

    try {
      const result = await dispatchMeetingSummary(
        sb,
        { ...BASE_ARGS, transcript },
        {
          dispatchClaude: async () => ({ ok: false, reason: "not_configured" }),
          dispatchCursor: async () => {
            cursorCalls++;
            return {
              ok: true,
              conversation_id: "c",
              session_id: "s",
              external_url: null,
            } satisfies SummaryDispatch;
          },
        },
      );

      assertEquals(result, { ok: false, reason: "not_configured" });
      assertEquals(cursorCalls, 0);
    } finally {
      if (previous === undefined) {
        Deno.env.delete("MEETING_SUMMARY_SKIP_CURSOR_CHARS");
      } else {
        Deno.env.set("MEETING_SUMMARY_SKIP_CURSOR_CHARS", previous);
      }
    }
  },
);

Deno.test(
  "a short transcript still dispatches to Cursor when Claude is not configured",
  async () => {
    let cursorCalls = 0;
    const transcript = "short transcript";
    const sb = fakeSupabase({
      zoom_recordings: [
        {
          tenant_id: BASE_ARGS.tenantId,
          id: BASE_ARGS.recordingId,
          transcription: transcript,
        },
      ],
    }) as unknown as DbClient;

    const result = await dispatchMeetingSummary(
      sb,
      { ...BASE_ARGS, transcript },
      {
        dispatchClaude: async () => ({ ok: false, reason: "not_configured" }),
        dispatchCursor: async () => {
          cursorCalls++;
          return {
            ok: true,
            conversation_id: "conv",
            session_id: "sess",
            external_url: "https://cursor.example",
          };
        },
      },
    );

    assertEquals(cursorCalls, 1);
    assertEquals(result.ok, true);
  },
);

Deno.test(
  "Claude success on a long transcript does not call Cursor",
  async () => {
    const transcript = "א".repeat(LONG_TRANSCRIPT_THRESHOLD + 50);
    let cursorCalls = 0;
    const sb = fakeSupabase({
      zoom_recordings: [
        {
          tenant_id: BASE_ARGS.tenantId,
          id: BASE_ARGS.recordingId,
          transcription: transcript,
        },
      ],
    }) as unknown as DbClient;

    const result = await dispatchMeetingSummary(
      sb,
      { ...BASE_ARGS, transcript },
      {
        dispatchClaude: async () => ({
          ok: true,
          conversation_id: "claude-conv",
          session_id: "",
          external_url: null,
        }),
        dispatchCursor: async () => {
          cursorCalls++;
          return { ok: false, reason: "error" };
        },
      },
    );

    assertEquals(cursorCalls, 0);
    assertEquals(result.ok, true);
  },
);

Deno.test(
  "a thread that did not take the summary never falls to Cursor or a model",
  async () => {
    let cursorCalls = 0;
    const transcript = "short transcript";
    const sb = fakeSupabase({
      zoom_recordings: [
        {
          tenant_id: BASE_ARGS.tenantId,
          id: BASE_ARGS.recordingId,
          transcription: transcript,
        },
      ],
    }) as unknown as DbClient;

    const result = await dispatchMeetingSummary(
      sb,
      { ...BASE_ARGS, transcript },
      {
        dispatchClaude: async () => ({ ok: false, reason: "thread_failed" }),
        dispatchCursor: async () => {
          cursorCalls++;
          return { ok: false, reason: "error" };
        },
      },
    );

    assertEquals(result, { ok: false, reason: "thread_failed" });
    assertEquals(cursorCalls, 0);
  },
);
