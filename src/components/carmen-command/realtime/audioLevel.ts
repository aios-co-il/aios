import type { RealtimeCallbacks } from "./realtimeTypes";

/**
 * Analyse Carmen's incoming audio every frame: write her output level (drives
 * the face) and report when she starts or stops speaking.
 */
export function watchAudioLevel(
  stream: MediaStream,
  cb: RealtimeCallbacks,
  isStopped: () => boolean,
  setFrame: (id: number) => void,
): AudioContext {
  const audioCtx = new AudioContext();
  const src = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  src.connect(analyser);
  const buf = new Uint8Array(analyser.frequencyBinCount);
  let speaking = false;
  function tick() {
    if (isStopped()) {
      return;
    }
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    cb.audioLevelRef.current = Math.min(1, rms * 4);
    const nowSpeaking = rms > 0.015;
    if (nowSpeaking !== speaking) {
      speaking = nowSpeaking;
      cb.onStateChange(speaking ? "speaking" : "listening");
    }
    setFrame(requestAnimationFrame(tick));
  }
  tick();
  return audioCtx;
}
