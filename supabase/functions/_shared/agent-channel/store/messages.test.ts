import { assertEquals, assertThrows } from "jsr:@std/assert@1";
import { duplicateSendResult } from "./messages.ts";

Deno.test(
  "malformed cached dispatches cannot become duplicate responses",
  () => {
    for (const dispatch of ["cached", 42, true, ["cached"], {}]) {
      assertThrows(
        () => duplicateSendResult({ metadata: { dispatch } }),
        Error,
        "Unable to replay stored dispatch result",
      );
    }
  },
);

Deno.test(
  "cached response objects retain all provider extension fields",
  () => {
    const dispatch = {
      ok: true,
      kind: "cursor",
      conversation_id: "conversation",
      status: "waiting_external",
      stream: false,
      accepted_message: "accepted",
      capabilities: {
        streaming_reply: false,
        async_reply: true,
        persistent_thread: true,
        attachments: true,
        tool_calls: true,
        callback_required: true,
        supports_cancel: true,
        provider_extension: "retained",
      },
      provider_extension: { custom: [1, false, null] },
    } as const;

    assertEquals(duplicateSendResult({ metadata: { dispatch } }), dispatch);
    assertEquals(duplicateSendResult({ metadata: {} }), null);
  },
);
