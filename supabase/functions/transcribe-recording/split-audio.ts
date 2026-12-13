import { CHUNK_TARGET_BYTES, geminiAudioFormat } from "./audio-format.ts";

// Split a too-large audio file into standalone playable chunks, when the
// container format allows it without a real demuxer:
// - MP3: frame-based; decoders resync at any byte offset, so plain byte slices work.
// - WAV: fixed-rate PCM; slice the data payload on blockAlign boundaries and
//   prepend a size-patched copy of the original header.
// Other formats (m4a/webm/ogg/flac) need a demuxer — return null and let the
// caller raise a clear error. (Extension recordings avoid this entirely by
// uploading pre-segmented parts — see audio_file_paths.)
export async function splitOversizedBlob(
  blob: Blob,
  contentType: string,
): Promise<Array<Blob> | null> {
  const format = geminiAudioFormat(contentType);

  if (format === "mp3") {
    const chunks: Array<Blob> = [];
    for (let off = 0; off < blob.size; off += CHUNK_TARGET_BYTES) {
      chunks.push(
        blob.slice(
          off,
          Math.min(off + CHUNK_TARGET_BYTES, blob.size),
          contentType,
        ),
      );
    }
    return chunks;
  }

  if (format === "wav") {
    return await splitWav(blob);
  }

  return null;
}

async function splitWav(blob: Blob): Promise<Array<Blob> | null> {
  const headLen = Math.min(blob.size, 4096);
  const head = new Uint8Array(await blob.slice(0, headLen).arrayBuffer());
  const dv = new DataView(head.buffer);
  const tag = (off: number) =>
    String.fromCharCode(head[off], head[off + 1], head[off + 2], head[off + 3]);

  if (blob.size < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE") {
    return null;
  }

  let off = 12;
  let blockAlign = 0;
  let dataOff = -1;
  while (off + 8 <= headLen) {
    const id = tag(off);
    const size = dv.getUint32(off + 4, true);
    if (id === "fmt ") {
      blockAlign = dv.getUint16(off + 8 + 12, true) || 0;
    }
    if (id === "data") {
      dataOff = off + 8;
      break;
    }
    off += 8 + size + (size % 2);
  }
  // 'data' chunk not found within the first 4KB — unusual layout, bail out.
  if (dataOff < 0 || blockAlign <= 0) {
    return null;
  }

  const dataLen = blob.size - dataOff;
  const payloadPerChunk =
    Math.floor((CHUNK_TARGET_BYTES - dataOff) / blockAlign) * blockAlign;
  if (payloadPerChunk <= 0) {
    return null;
  }

  const chunks: Array<Blob> = [];
  for (let start = 0; start < dataLen; start += payloadPerChunk) {
    const segLen = Math.min(payloadPerChunk, dataLen - start);
    const header = head.slice(0, dataOff);
    const hdv = new DataView(header.buffer);
    hdv.setUint32(4, dataOff - 8 + segLen, true); // RIFF chunk size
    hdv.setUint32(dataOff - 4, segLen, true); // data chunk size
    chunks.push(
      new Blob(
        [header, blob.slice(dataOff + start, dataOff + start + segLen)],
        { type: "audio/wav" },
      ),
    );
  }
  return chunks;
}
