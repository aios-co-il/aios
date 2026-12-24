// The start of the meeting, the only part the matching model reads.

const OPENING_WORDS = 600;

export function transcriptOpening(transcription: string): string {
  return transcription.split(/\s+/).slice(0, OPENING_WORDS).join(" ");
}

// The `[mm:ss] speaker:` that starts each transcript line.
const SPEAKER_LABEL = /\[(?:\d+:)?\d{1,2}:\d{2}\]\s+([^:[\]]+):/g;

/**
 * Whether every word of the client's name is in the topic or was said. A
 * speaker's own name counts only when it holds a full name of two words or
 * more: a one-word client can share it with anyone who speaks.
 */
export function isClientNamed(
  clientName: string,
  { topic, opening }: { topic: string | null; opening: string },
): boolean {
  const words = clientName.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const isNamedIn = (text: string) =>
    words.every((word) => text.toLowerCase().includes(word));
  if (words.length === 0) {
    return false;
  }
  if (isNamedIn(`${topic ?? ""} ${opening.replace(SPEAKER_LABEL, " ")}`)) {
    return true;
  }
  return (
    words.length > 1 &&
    [...opening.matchAll(SPEAKER_LABEL)].some(([, speaker]) =>
      isNamedIn(speaker),
    )
  );
}
