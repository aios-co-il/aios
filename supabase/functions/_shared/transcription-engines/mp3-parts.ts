/** Reads an MP3 at an address in byte ranges, so a long meeting is never whole in memory. */

/** The run's error when the recording has no MP3; the screen explains it. */
export const NEEDS_MP3_ERROR = "needs_mp3";

// Meeting MP3s are about 64 kbps; only used when the length is unknown.
const TYPICAL_BYTES_PER_SECOND = 8_000;

export interface Mp3Info {
  bytes: number;
  estimatedSeconds: number;
}

/** The file's size; throws `needs_mp3` for other media, which cannot be cut at any byte. */
export async function readMp3Info(
  url: string,
  signal: AbortSignal,
): Promise<Mp3Info> {
  const response = await fetchRange(url, 0, 0, signal);
  await response.body?.cancel();
  const type = response.headers.get("content-type") ?? "";
  if (!/mpeg|mp3/.test(type) && !new URL(url).pathname.endsWith(".mp3")) {
    throw new Error(NEEDS_MP3_ERROR);
  }
  const bytes = Number(response.headers.get("content-range")?.split("/")[1]);
  if (!bytes) {
    throw new Error("audio size is unknown");
  }
  return { bytes, estimatedSeconds: bytes / TYPICAL_BYTES_PER_SECOND };
}

export async function readMp3Part(
  url: string,
  mp3: Mp3Info,
  part: { index: number; partCount: number },
  signal: AbortSignal,
): Promise<Blob> {
  const partBytes = Math.ceil(mp3.bytes / part.partCount);
  const first = part.index * partBytes;
  const last = Math.min(first + partBytes, mp3.bytes) - 1;
  const response = await fetchRange(url, first, last, signal);
  return new Blob([await response.arrayBuffer()], { type: "audio/mpeg" });
}

async function fetchRange(
  url: string,
  first: number,
  last: number,
  signal: AbortSignal,
): Promise<Response> {
  const response = await fetch(url, {
    headers: { Range: `bytes=${first}-${last}` },
    signal,
  });
  // 200 would be the whole file: the server ignored the range.
  if (response.status !== 206) {
    await response.body?.cancel();
    throw new Error(`audio range answered ${response.status}`);
  }
  return response;
}
