import type { RealtimeCallbacks } from "./realtimeTypes";
import { runTool } from "./runTool";

/** Realtime server event, as much of it as this client reads. */
type RealtimeEvent = {
  type?: string;
  delta?: unknown;
  transcript?: unknown;
  item?: {
    type?: string;
    name: string;
    arguments: string;
    call_id: string;
  };
  error?: { message?: string };
};

/**
 * The data-channel side of a live session: handles server events and speaks
 * text. OpenAI rejects response.create while a response is still streaming
 * ("Conversation already has an active response in progress"), so tool
 * answers and spoken text wait until the active one finishes.
 */
export function realtimeEvents(
  dc: RTCDataChannel,
  cb: RealtimeCallbacks,
  isStopped: () => boolean,
) {
  let assistantBuf = "";
  let responseActive = false;
  let pendingResponseCreate = false;
  let pendingSpeak: string | null = null;

  function speakNow(text: string) {
    if (isStopped() || dc.readyState !== "open") {
      return;
    }
    const clean = text.trim().slice(0, 4000);
    if (!clean) {
      return;
    }
    dc.send(
      JSON.stringify({
        type: "response.create",
        response: {
          instructions:
            "Say the following to the user in warm Israeli Hebrew, verbatim, with no extra commentary:\n\n" +
            clean,
        },
      }),
    );
  }

  function responseDone() {
    responseActive = false;
    if (assistantBuf.trim()) {
      cb.onAssistantDone(assistantBuf.trim());
    }
    assistantBuf = "";
    if (pendingSpeak && !isStopped()) {
      const next = pendingSpeak;
      pendingSpeak = null;
      speakNow(next);
    } else if (pendingResponseCreate && !isStopped()) {
      pendingResponseCreate = false;
      dc.send(JSON.stringify({ type: "response.create" }));
    }
  }

  async function outputItemDone(item: RealtimeEvent["item"]) {
    if (item?.type !== "function_call" || isStopped()) {
      return;
    }
    const answer = await runTool(item.name, item.arguments, cb);
    if (answer === null || isStopped()) {
      return;
    }
    dc.send(
      JSON.stringify({
        type: "conversation.item.create",
        item: {
          type: "function_call_output",
          call_id: item.call_id,
          output: answer.slice(0, 8000),
        },
      }),
    );
    if (responseActive) {
      pendingResponseCreate = true;
    } else {
      dc.send(JSON.stringify({ type: "response.create" }));
    }
  }

  async function onMessage(e: MessageEvent) {
    let ev: RealtimeEvent;
    try {
      ev = JSON.parse(e.data);
    } catch {
      return;
    }
    switch (ev.type) {
      case "response.created":
        responseActive = true;
        break;
      // GA and beta event names for the spoken-answer transcript
      case "response.output_audio_transcript.delta":
      case "response.audio_transcript.delta":
        if (typeof ev.delta === "string") {
          assistantBuf += ev.delta;
          cb.onAssistantDelta(ev.delta);
        }
        break;
      case "response.done":
        responseDone();
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof ev.transcript === "string" && ev.transcript.trim()) {
          cb.onUserTranscript(ev.transcript.trim());
        }
        break;
      case "response.output_item.done":
        await outputItemDone(ev.item);
        break;
      case "error":
        cb.onError(ev.error?.message ?? "Realtime error");
        break;
    }
  }

  function speakText(text: string) {
    if (isStopped()) {
      return;
    }
    if (responseActive) {
      pendingSpeak = text;
    } else {
      speakNow(text);
    }
  }

  return { onMessage, speakText };
}
