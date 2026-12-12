import { vi } from "vitest";

/** Every effect the voice client has on the browser, in order. */
const rtc = vi.hoisted(() => ({
  log: [] as Array<unknown>,
  dc: null as null | {
    readyState: string;
    onmessage: ((e: { data: string }) => Promise<void>) | null;
  },
  pc: null as null | {
    connectionState: string;
    ontrack: ((e: { streams: Array<unknown> }) => void) | null;
    onconnectionstatechange: (() => void) | null;
  },
  frames: [] as Array<() => void>,
  levels: [] as Array<number>,
  fetchOk: true,
}));

export { rtc };

/** A fake browser: peer connection, mic, audio element and analyser. */
export function installFakeBrowser() {
  rtc.log.length = 0;
  rtc.frames.length = 0;
  rtc.levels = [];
  rtc.fetchOk = true;
  function log(...a: Array<unknown>) {
    rtc.log.push(a);
  }
  function track(kind: string) {
    return {
      kind,
      set enabled(v: boolean) {
        log("track.enabled", kind, v);
      },
      stop: () => log("track.stop", kind),
    };
  }
  const mic = {
    getTracks: () => [track("audio")],
    getAudioTracks: () => [track("audio")],
  };
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia: async (c: unknown) => (log("getUserMedia", c), mic),
    },
  });
  vi.stubGlobal(
    "RTCPeerConnection",
    class {
      connectionState = "new";
      ontrack = null;
      onconnectionstatechange = null;
      constructor() {
        rtc.pc = this;
      }
      addTrack = (t: { kind: string }) => log("addTrack", t.kind);
      createDataChannel = (name: string) => {
        log("createDataChannel", name);
        rtc.dc = {
          readyState: "open",
          onmessage: null,
          send: (m: string) => log("send", JSON.parse(m)),
          close: () => log("dc.close"),
        } as typeof rtc.dc;
        return rtc.dc;
      };
      createOffer = async () => ({ type: "offer", sdp: "OFFER" });
      setLocalDescription = async (d: unknown) => log("setLocal", d);
      setRemoteDescription = async (d: unknown) => log("setRemote", d);
      close = () => log("pc.close");
    },
  );
  vi.stubGlobal(
    "Audio",
    class {
      autoplay = false;
      set srcObject(v: unknown) {
        log("audio.srcObject", v);
      }
      set muted(v: boolean) {
        log("audio.muted", v);
      }
    },
  );
  vi.stubGlobal(
    "AudioContext",
    class {
      createMediaStreamSource = (s: unknown) => ({
        connect: () => log("source.connect", s),
      });
      createAnalyser = () => ({
        fftSize: 0,
        frequencyBinCount: 4,
        getByteTimeDomainData: (buf: Uint8Array) =>
          buf.fill(rtc.levels.shift() ?? 128),
      });
      close = async () => log("ctx.close");
    },
  );
  vi.stubGlobal("requestAnimationFrame", (f: () => void) => {
    rtc.frames.push(f);
    return rtc.frames.length;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) =>
    log("cancelAnimationFrame", id),
  );
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    log("fetch", url, init);
    return {
      ok: rtc.fetchOk,
      status: rtc.fetchOk ? 200 : 403,
      text: async () => (rtc.fetchOk ? "ANSWER" : "denied ".repeat(60)),
    };
  });
}

/** Callbacks that record what the client reported. */
export function recordingCallbacks() {
  function log(...a: Array<unknown>) {
    rtc.log.push(["cb", ...a]);
  }
  return {
    onUserTranscript: (t: string) => log("user", t),
    onAssistantDelta: (d: string) => log("delta", d),
    onAssistantDone: (t: string) => log("done", t),
    onToolCall: async (q: string) => (log("tool", q), `answer:${q}`),
    onSavePronunciation: async (t: string, s: string) => (
      log("pron", t, s),
      "saved"
    ),
    onStateChange: (s: string) => log("state", s),
    onError: (m: string) => log("error", m),
    audioLevelRef: { current: 0 },
  };
}
