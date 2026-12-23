import { useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Where a recorded answer is: idle, recording, being transcribed, refused the microphone, or
 * failed. "unsupported" is a browser without recording, where the button is hidden.
 */
export type VoiceState =
  "idle" | "recording" | "transcribing" | "denied" | "error" | "unsupported";

/** Whether this browser can record at all (old Safari and some in-app browsers cannot). */
function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder === "function" &&
    !!navigator.mediaDevices?.getUserMedia
  );
}

/** Longest recording, in milliseconds; the server refuses bigger files anyway. */
const MAX_RECORDING_MS = 3 * 60_000;

/**
 * Records one answer in the browser and asks onboarding-chat to transcribe it (David, 23.12):
 * a recording, not a live call, so only the transcription is paid. The text comes back to the
 * caller, who puts it in the message box to check and send.
 */
export function useVoiceAnswer(
  token: string | undefined,
  onText: (text: string) => void,
) {
  const [state, setState] = useState<VoiceState>(() =>
    canRecord() ? "idle" : "unsupported",
  );
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<number | null>(null);

  const start = useCallback(async () => {
    if (
      !token ||
      state === "recording" ||
      state === "transcribing" ||
      state === "unsupported"
    ) {
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      const media = new MediaRecorder(stream);
      const chunks: Array<Blob> = [];
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        void transcribe(token, new Blob(chunks, { type: media.mimeType })).then(
          (text) => {
            if (text) {
              onText(text);
              setState("idle");
            } else {
              setState("error");
            }
          },
        );
        setState("transcribing");
      };
      recorder.current = media;
      media.start();
      setState("recording");
      stopTimer.current = window.setTimeout(
        () => media.state === "recording" && media.stop(),
        MAX_RECORDING_MS,
      );
    } catch (error) {
      console.error("onboarding voice: microphone failed", error);
      setState(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "denied"
          : "error",
      );
    }
  }, [token, state, onText]);

  const stop = useCallback(() => {
    if (stopTimer.current) {
      window.clearTimeout(stopTimer.current);
    }
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
    }
  }, []);

  return { state, start, stop };
}

/** Sends the recording to onboarding-chat; the text, or null when it failed. */
async function transcribe(token: string, audio: Blob): Promise<string | null> {
  const bytes = new Uint8Array(await audio.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const { data, error } = await supabase.functions.invoke<{ text?: string }>(
    "onboarding-chat",
    { body: { token, audio: btoa(binary), mime_type: audio.type } },
  );
  if (error) {
    console.error("onboarding voice: transcription failed", error);
    return null;
  }
  return data?.text?.trim() || null;
}
