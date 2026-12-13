/** Reading a transcript: its word and speaker counts, and a safe file name. */

/** Words, and distinct "[time] Speaker:" names at the start of a line. */
export function transcriptStats(transcript: string) {
  const words = transcript ? transcript.split(/\s+/).filter(Boolean).length : 0;
  const speakers = new Set(
    transcript
      .split("\n")
      .map((line) => line.match(/^\[[^\]]+\]\s+([^:]+):/)?.[1]?.trim())
      .filter(Boolean),
  ).size;
  return { words, speakers };
}

/** A name without path or reserved characters, at most 100 long. */
export function safeFileName(value: string): string {
  return (
    value
      .replace(/[\\/:*?"<>|]+/g, "-")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 100) || "transcript"
  );
}

/** Saves the transcript as a UTF-8 text file named after the meeting. */
export function downloadTranscript(
  transcript: string,
  meetingTopic: string | null,
): void {
  const blob = new Blob([transcript], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFileName(meetingTopic || "תמלול פגישה")}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}
