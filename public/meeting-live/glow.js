// Pulses the picture's halo with the loudness of the assistant's voice (the remote audio stream).
export function watchSpeaking(stream, onLevel) {
  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.frequencyBinCount);
  let smooth = 0;
  const tick = () => {
    analyser.getByteFrequencyData(data);
    const avg = data.reduce((sum, v) => sum + v, 0) / data.length / 255;
    smooth = smooth * 0.7 + avg * 0.3;
    onLevel(Math.min(1, smooth * 4));
    requestAnimationFrame(tick);
  };
  tick();
  return () => ctx.close();
}
