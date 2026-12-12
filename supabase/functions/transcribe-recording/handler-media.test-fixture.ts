// Seeded randomness and fake audio files (MP3-like bytes, WAV headers) for
// handler-scenarios.test-fixture.ts, and the single recording file a seed picks.

export const MB = 1024 * 1024;

export function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

export function audio(size: number, first = 0xff): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes[0] = first;
  for (let i = 1; i < Math.min(size, 64); i++) {
    bytes[i] = (i * 7 + size) % 251;
  }
  return bytes;
}

export function wav(size: number, valid: boolean): Uint8Array {
  const bytes = audio(size, 0);
  const dv = new DataView(bytes.buffer);
  const put = (at: number, tag: string) =>
    [...tag].forEach((c, i) => (bytes[at + i] = c.charCodeAt(0)));
  put(0, "RIFF");
  dv.setUint32(4, size - 8, true);
  put(8, valid ? "WAVE" : "AVI ");
  put(12, "LIST");
  dv.setUint32(16, 3, true);
  put(24, "fmt ");
  dv.setUint32(28, 16, true);
  dv.setUint16(32, 1, true);
  dv.setUint16(34, 1, true);
  dv.setUint32(36, 16000, true);
  dv.setUint32(40, 32000, true);
  dv.setUint16(44, 2, true);
  dv.setUint16(46, 16, true);
  put(48, "data");
  dv.setUint32(52, size - 56, true);
  return bytes;
}

export function singleFile(
  rnd: () => number,
): { bytes: Uint8Array; type: string } | null {
  const r = rnd();
  const types = [
    "audio/mpeg",
    "audio/wav",
    "audio/mp4",
    "video/webm",
    "audio/ogg;codecs=opus",
    "audio/flac",
    "",
  ];
  const type = types[Math.floor(rnd() * types.length)];
  if (r < 0.05) {
    return null;
  }
  if (r < 0.1) {
    return { bytes: audio(400, "<".charCodeAt(0)), type: "text/html" };
  }
  if (r < 0.13) {
    return { bytes: audio(26 * MB), type: "audio/mpeg" };
  }
  if (r < 0.16) {
    return { bytes: wav(26 * MB + 3, rnd() < 0.8), type: "audio/wav" };
  }
  if (r < 0.18) {
    return { bytes: audio(26 * MB), type: "audio/mp4" };
  }
  if (r < 0.19) {
    return { bytes: audio(151 * MB), type: "audio/mpeg" };
  }
  return { bytes: audio(500 + Math.floor(rnd() * 9000)), type };
}
