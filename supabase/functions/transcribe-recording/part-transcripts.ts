// Groups the pre-segmented parts per channel and transcribes them with
// Whisper's verbose output (per-segment timings).
import { aiTranscribeVerbose } from "../_shared/ai.ts";
import { WHISPER_MAX_BYTES } from "./audio-format.ts";

export type PartResult = {
  channel: string;
  part: number;
  segments: Array<{ start: number; end: number; text: string }>;
  duration: number;
};

export type ChannelParts = Map<string, Array<{ path: string; part: number }>>;

function partChannel(path: string): {
  channel: "mic" | "sys" | "mixed";
  part: number;
} {
  const m = path.match(/_(mic|sys|audio)_part(\d+)\.\w+$/);
  if (!m) {
    return { channel: "mixed", part: 0 };
  }
  return {
    channel: m[1] === "audio" ? "mixed" : (m[1] as "mic" | "sys"),
    part: parseInt(m[2], 10),
  };
}

/** Groups parts per channel, ordered by part number (fallback: array order). */
export function groupChannels(
  paths: Array<string>,
  sysFullPath: string | undefined,
  skipSys: boolean,
): ChannelParts {
  const channels: ChannelParts = new Map();
  paths
    .filter((path) => path !== sysFullPath)
    .filter((path) => !(skipSys && partChannel(path).channel === "sys"))
    .forEach((path, i) => {
      const { channel, part } = partChannel(path);
      if (!channels.has(channel)) {
        channels.set(channel, []);
      }
      channels.get(channel)!.push({ path, part: part || i + 1 });
    });
  for (const list of channels.values()) {
    list.sort((a, b) => a.part - b.part);
  }
  return channels;
}

/** Downloads and transcribes every part in parallel (each is a few MB). */
export function transcribeParts(
  supabase: any,
  channels: ChannelParts,
): Promise<Array<PartResult>> {
  const jobs: Array<Promise<PartResult>> = [];
  for (const [channel, list] of channels.entries()) {
    for (const { path, part } of list) {
      jobs.push(
        (async () => {
          const { data: blob, error } = await supabase.storage
            .from("recordings")
            .download(path);
          if (error || !blob) {
            throw new Error(
              `Failed to download segment ${path}: ${error?.message || "unknown"}`,
            );
          }
          if (blob.size > WHISPER_MAX_BYTES) {
            throw new Error(`Segment ${path} exceeds 25MB`);
          }
          console.log(
            `🎙️ Transcribing ${channel} part ${part} (${(blob.size / 1024 / 1024).toFixed(1)}MB)`,
          );
          const verbose = await aiTranscribeVerbose(blob, {
            language: "he",
            filename: `part.webm`,
          });
          if (!verbose) {
            throw new Error(`Whisper failed on segment ${path}`);
          }
          return {
            channel,
            part,
            segments: verbose.segments,
            duration: verbose.duration,
          };
        })(),
      );
    }
  }
  return Promise.all(jobs);
}
