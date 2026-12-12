import {
  installFakeBrowser,
  recordingCallbacks,
  rtc,
} from "./realtimeVoice.test-fixture";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startRealtimeVoice } from "./realtimeVoice";

beforeEach(() => installFakeBrowser());
afterEach(() => vi.unstubAllGlobals());

function setConnection(state: string) {
  if (rtc.pc) {
    rtc.pc.connectionState = state;
  }
}

async function event(ev: unknown) {
  await rtc.dc?.onmessage?.({
    data: typeof ev === "string" ? ev : JSON.stringify(ev),
  });
}

describe("startRealtimeVoice characterization", () => {
  it("connects, streams an answer, runs tools and queues responses", async () => {
    const cb = recordingCallbacks();
    const h = await startRealtimeVoice("secret", "gpt rt", cb);
    await event("not json");
    await event({ type: "response.created" });
    await event({
      type: "response.output_audio_transcript.delta",
      delta: "של",
    });
    await event({ type: "response.audio_transcript.delta", delta: "ום " });
    await event({ type: "response.audio_transcript.delta", delta: 5 });
    await event({
      type: "response.output_item.done",
      item: {
        type: "function_call",
        name: "ask_carmen",
        call_id: "c1",
        arguments: '{"question":"מה?"}',
      },
    });
    h.speakText("עדכון");
    h.speakText("עדכון אחרון");
    await event({ type: "response.done" });
    await event({ type: "response.done" });
    await event({
      type: "response.output_item.done",
      item: {
        type: "function_call",
        name: "save_pronunciation",
        call_id: "c2",
        arguments: '{"term":"AIOS","spoken":"איי-או-אס"}',
      },
    });
    await event({
      type: "response.output_item.done",
      item: {
        type: "function_call",
        name: "other",
        call_id: "c3",
        arguments: "{bad",
      },
    });
    await event({
      type: "response.output_item.done",
      item: { type: "message" },
    });
    await event({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: "  היי  ",
    });
    await event({
      type: "conversation.item.input_audio_transcription.completed",
      transcript: "  ",
    });
    await event({ type: "error", error: { message: "rate" } });
    await event({ type: "error" });
    h.speakText("   ");
    h.speakText("x".repeat(4100));
    expect(rtc.log).toMatchSnapshot();
  });

  it("drives the audio level and speaking state, and stops cleanly", async () => {
    const cb = recordingCallbacks();
    const h = await startRealtimeVoice("s", "m", cb);
    rtc.levels = [128, 140, 160, 129, 128];
    rtc.pc?.ontrack?.({ streams: ["remote-stream"] });
    for (let i = 0; i < 4; i++) {
      rtc.frames.shift()?.();
    }
    const level = cb.audioLevelRef.current;
    setConnection("failed");
    rtc.pc?.onconnectionstatechange?.();
    setConnection("connected");
    rtc.pc?.onconnectionstatechange?.();
    h.setMicMuted(true);
    h.setOutputMuted(true);
    h.stop();
    rtc.frames.shift()?.();
    setConnection("disconnected");
    rtc.pc?.onconnectionstatechange?.();
    h.speakText("after stop");
    await event({
      type: "response.output_item.done",
      item: {
        type: "function_call",
        name: "ask_carmen",
        call_id: "c",
        arguments: "{}",
      },
    });
    await new Promise((r) => setTimeout(r, 0));
    expect([level, cb.audioLevelRef.current, rtc.log]).toMatchSnapshot();
  });

  it("closes everything when the handshake fails", async () => {
    rtc.fetchOk = false;
    await expect(
      startRealtimeVoice("s", "m", recordingCallbacks()),
    ).rejects.toThrowErrorMatchingSnapshot();
    expect(rtc.log).toMatchSnapshot();
  });
});
