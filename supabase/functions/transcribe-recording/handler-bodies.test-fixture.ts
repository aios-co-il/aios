// Request bodies and model answers for handler-network.test-fixture.ts:
// how a call is logged, and what Scribe and Whisper say for an audio size.

export const ISO_TIME = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

export async function describeBody(init?: RequestInit): Promise<unknown> {
  const body = init?.body;
  if (!body) {
    return null;
  }
  if (body instanceof FormData) {
    const fields: Array<unknown> = [];
    for (const [name, value] of body.entries()) {
      fields.push(
        typeof value === "string"
          ? [name, value]
          : [
              name,
              (value as File).name,
              value.size,
              value.type,
              [...new Uint8Array(await value.slice(0, 48).arrayBuffer())].join(
                ",",
              ),
            ],
      );
    }
    return fields;
  }
  const text =
    typeof body === "string" ? body : await new Response(body).text();
  const masked = text.replace(ISO_TIME, "<time>");
  try {
    const parsed = JSON.parse(masked);
    return digestImages(parsed);
  } catch {
    return masked;
  }
}

/** Vision requests inline images as data URLs: keep only their length. */
function digestImages(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_k, v) =>
      typeof v === "string" && v.startsWith("data:")
        ? `data-url(${v.length})`
        : v,
    ),
  );
}

/** A verbose Whisper answer that depends only on the audio's size. */
export function verboseFor(size: number) {
  const n = (size % 3) + 1;
  const segments = Array.from({ length: n }, (_, i) => ({
    start: i * 2 + (size % 5),
    end: i * 2 + 1.5 + (size % 5),
    text: i === 1 && size % 4 === 0 ? "  " : `seg${size % 97}-${i}`,
    no_speech_prob: i === 2 ? 0.9 : 0.1,
  }));
  return { text: `t${size}`, segments, duration: 10 + (size % 7) };
}

export function scribeFor(size: number) {
  const words = [];
  for (let i = 0; i < 6; i++) {
    words.push({
      type: i === 3 ? "audio_event" : "word",
      text: i === 4 && size % 2 ? "" : ` w${i}`,
      start: i * 3,
      end: i * 3 + (i % 2 ? 4 : 1),
      speaker_id: `speaker_${(i + size) % 3}`,
    });
  }
  return { words };
}
