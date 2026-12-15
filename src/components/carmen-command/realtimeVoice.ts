// WebRTC client for OpenAI Realtime — Carmen's live voice conversation.
// The ephemeral client secret comes from the carmen-realtime-session edge
// function; audio flows browser<->OpenAI directly, events over a data channel.
import type {
  RealtimeCallbacks,
  RealtimeHandle,
} from "./realtime/realtimeTypes";
import { watchAudioLevel } from "./realtime/audioLevel";
import { realtimeEvents } from "./realtime/realtimeEvents";

export type { RealtimeCallbacks, RealtimeHandle };

export async function startRealtimeVoice(
  clientSecret: string,
  model: string,
  cb: RealtimeCallbacks,
): Promise<RealtimeHandle> {
  const pc = new RTCPeerConnection();
  const mic = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  mic.getTracks().forEach((t) => pc.addTrack(t, mic));

  const audioEl = new Audio();
  audioEl.autoplay = true;
  let stopped = false;
  let raf = 0;
  let audioCtx: AudioContext | null = null;
  function isStopped() {
    return stopped;
  }

  pc.ontrack = (e) => {
    audioEl.srcObject = e.streams[0];
    // Analyser on Carmen's audio: drives the face + speaking/listening state
    audioCtx = watchAudioLevel(e.streams[0], cb, isStopped, (id) => {
      raf = id;
    });
  };

  const dc = pc.createDataChannel("oai-events");
  const events = realtimeEvents(dc, cb, isStopped);
  dc.onmessage = events.onMessage;

  // Surface transport failures (network blocks WebRTC/UDP, ICE failure) —
  // otherwise the session looks alive while no audio ever flows
  pc.onconnectionstatechange = () => {
    if (stopped) {
      return;
    }
    if (
      pc.connectionState === "failed" ||
      pc.connectionState === "disconnected"
    ) {
      cb.onError(`WebRTC connection ${pc.connectionState}`);
    }
  };

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  const resp = await fetch(
    `https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(model)}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clientSecret}`,
        "Content-Type": "application/sdp",
      },
      body: offer.sdp,
    },
  );
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    mic.getTracks().forEach((t) => t.stop());
    pc.close();
    throw new Error(
      `Realtime handshake failed (${resp.status}): ${detail.slice(0, 300)}`,
    );
  }
  await pc.setRemoteDescription({ type: "answer", sdp: await resp.text() });

  return {
    setMicMuted: (muted: boolean) => {
      mic.getAudioTracks().forEach((t) => {
        t.enabled = !muted;
      });
    },
    setOutputMuted: (muted: boolean) => {
      audioEl.muted = muted;
    },
    speakText: events.speakText,
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      try {
        dc.close();
      } catch {
        /* already closed */
      }
      try {
        pc.close();
      } catch {
        /* already closed */
      }
      mic.getTracks().forEach((t) => t.stop());
      audioEl.srcObject = null;
      audioCtx?.close().catch(() => {});
      cb.audioLevelRef.current = 0;
    },
  };
}
