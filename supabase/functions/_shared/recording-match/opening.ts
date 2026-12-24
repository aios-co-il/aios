// The start of the meeting, the only part the matching model reads.

const OPENING_WORDS = 600;

export function transcriptOpening(transcription: string): string {
  return transcription.split(/\s+/).slice(0, OPENING_WORDS).join(" ");
}

/** Whether every word of the client's name appears in the text. */
export function isClientNamed(
  clients: Array<{ id: string; name: string }>,
  clientId: string,
  text: string,
): boolean {
  const name = clients.find((client) => client.id === clientId)?.name ?? "";
  const words = name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const lowerText = text.toLowerCase();
  return words.length > 0 && words.every((word) => lowerText.includes(word));
}
