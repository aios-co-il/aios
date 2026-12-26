/** Reads `[mm:ss] speaker: text` transcripts back into timed lines. */

export interface TranscriptLine {
  at: number;
  speaker: string;
  text: string;
}

const LINE = /^\[(?:(\d+):)?(\d{1,2}):(\d{2})\]\s+([^:]+):\s*(.*)$/;

export function parseTranscriptLines(
  transcript: string | null,
): Array<TranscriptLine> {
  return (transcript ?? "").split("\n").flatMap((raw) => {
    const match = LINE.exec(raw.trim());
    if (!match) {
      return [];
    }
    const [, hours, minutes, seconds, speaker, text] = match;
    const at =
      Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
    return [{ at, speaker: speaker.trim(), text: text.trim() }];
  });
}
