import { assertEquals } from "jsr:@std/assert@1";

import type { DbClient } from "../../_shared/supabase-clients.ts";
import { fakeSupabase } from "../../_shared/testing/fake-supabase.ts";
import type { WebhookCall } from "../request/webhook-call.ts";
import { transcribeVoiceNote } from "./voice-note.ts";

/** Builds a minimal private-chat WebhookCall for voice transcription tests. */
function makeCall(messageId = "MSG-VOICE-1"): WebhookCall {
  return {
    supabaseClient: fakeSupabase({}) as unknown as DbClient,
    webhookData: {
      typeWebhook: "outgoingMessageReceived",
      idMessage: messageId,
      senderData: {
        chatId: "972500000001@c.us",
        sender: "972500000001@c.us",
      },
      messageData: {
        typeMessage: "audioMessage",
        fileMessageData: { downloadUrl: "https://media.test/voice.ogg" },
      },
    },
    instanceId: "1101000001",
    integration: {
      id: "integ-1",
      tenant_id: "tenant-1",
      user_id: "user-1",
      settings: {},
      instance_id: "1101000001",
      api_key: "token",
    },
    tenantId: "tenant-1",
    connectionUserId: "user-1",
    apiToken: "token",
    connectionDisplayName: "David",
    typeWebhook: "outgoingMessageReceived",
    selfWid: "972500000001@c.us",
    senderWid: "972500000001@c.us",
    isIncoming: false,
    isOutgoing: true,
    isManualOutgoing: true,
  };
}

Deno.test("transcribeVoiceNote error logging (aios#1672)", async (t) => {
  await t.step("logs HTTP status when audio download fails", async () => {
    const realFetch = globalThis.fetch;
    const realLog = console.log;
    const realError = console.error;
    const logs: Array<string> = [];
    const errors: Array<string> = [];
    console.log = (...args: Array<unknown>) => logs.push(JSON.stringify(args));
    console.error = (...args: Array<unknown>) =>
      errors.push(JSON.stringify(args));
    globalThis.fetch = () =>
      Promise.resolve(new Response("gone", { status: 404 }));

    try {
      const call = makeCall("MSG-404");
      const text = await transcribeVoiceNote(call, {
        typeMessage: "audioMessage",
        fileMessageData: { downloadUrl: "https://media.test/voice.ogg" },
      });

      assertEquals(text, "[הודעת קול · download_failed]");
      assertEquals(
        errors.some(
          (line) =>
            line.includes("[green-api] voice download failed") &&
            line.includes("404") &&
            line.includes("MSG-404"),
        ),
        true,
      );
      assertEquals(
        logs.some(
          (line) =>
            line.includes("[green-api] voice resolve") &&
            line.includes("download_http_404"),
        ),
        true,
      );
    } finally {
      globalThis.fetch = realFetch;
      console.log = realLog;
      console.error = realError;
    }
  });

  await t.step("logs audio byte size when audio is empty", async () => {
    const realFetch = globalThis.fetch;
    const realLog = console.log;
    const realError = console.error;
    const logs: Array<string> = [];
    const errors: Array<string> = [];
    console.log = (...args: Array<unknown>) => logs.push(JSON.stringify(args));
    console.error = (...args: Array<unknown>) =>
      errors.push(JSON.stringify(args));
    globalThis.fetch = () =>
      Promise.resolve(new Response(new Uint8Array(0), { status: 200 }));

    try {
      const call = makeCall("MSG-EMPTY");
      const text = await transcribeVoiceNote(call, {
        typeMessage: "audioMessage",
        fileMessageData: { downloadUrl: "https://media.test/voice.ogg" },
      });

      assertEquals(text, "[הודעת קול · empty_audio]");
      assertEquals(
        errors.some(
          (line) =>
            line.includes("[green-api] voice invalid audio size") &&
            line.includes("MSG-EMPTY"),
        ),
        true,
      );
      assertEquals(
        logs.some(
          (line) =>
            line.includes("[green-api] voice resolve") &&
            line.includes("invalid_size_0"),
        ),
        true,
      );
    } finally {
      globalThis.fetch = realFetch;
      console.log = realLog;
      console.error = realError;
    }
  });

  await t.step(
    "logs failure reason when Whisper returns no transcript",
    async () => {
      const realFetch = globalThis.fetch;
      const realLog = console.log;
      const realError = console.error;
      const logs: Array<string> = [];
      const errors: Array<string> = [];
      console.log = (...args: Array<unknown>) =>
        logs.push(JSON.stringify(args));
      console.error = (...args: Array<unknown>) =>
        errors.push(JSON.stringify(args));
      globalThis.fetch = () =>
        Promise.resolve(
          new Response(new Uint8Array([1, 2, 3]), { status: 200 }),
        );

      try {
        const call = makeCall("MSG-WHISPER-FAIL");
        const text = await transcribeVoiceNote(call, {
          typeMessage: "audioMessage",
          fileMessageData: { downloadUrl: "https://media.test/voice.ogg" },
        });

        assertEquals(text, "[הודעת קול · transcription_failed]");
        assertEquals(
          errors.some(
            (line) =>
              line.includes("[green-api] voice transcription failed") &&
              line.includes("MSG-WHISPER-FAIL"),
          ),
          true,
        );
        assertEquals(
          logs.some(
            (line) =>
              line.includes("[green-api] voice resolve") &&
              line.includes("empty_or_failed_whisper"),
          ),
          true,
        );
      } finally {
        globalThis.fetch = realFetch;
        console.log = realLog;
        console.error = realError;
      }
    },
  );
});
