import type { DbClient } from "../supabase-clients.ts";
import { parseTranscriptLines } from "./transcript-lines.ts";

// Scribe takes 100 keyterms before it bills a 20-second minimum, at most 50
// characters and 5 words each; OpenAI refuses angle brackets and line breaks.
const MAX_HINTS = 100;
const MAX_HINT_CHARS = 50;
const MAX_HINT_WORDS = 5;

/** The names an engine should spell right: participants, the client and the org's team. */
export async function loadNameHints(
  admin: DbClient,
  recording: { tenant_id: string; client_id: string | null },
  referenceTranscript: string | null,
): Promise<Array<string>> {
  const speakers = parseTranscriptLines(referenceTranscript).map(
    (line) => line.speaker,
  );
  const clientQuery = admin
    .from("clients")
    .select("name, contact_name")
    .eq("tenant_id", recording.tenant_id);
  const [clients, team] = await Promise.all([
    // A meeting with no client can mention any of them.
    recording.client_id
      ? clientQuery.eq("id", recording.client_id)
      : clientQuery.eq("status", "active").order("name").limit(MAX_HINTS),
    admin
      .from("campaigners")
      .select("full_name")
      .eq("tenant_id", recording.tenant_id)
      .eq("active", true)
      .limit(MAX_HINTS),
  ]);
  if (clients.error || team.error) {
    console.error(
      "[transcription-engine] name hints failed to load",
      clients.error?.message ?? team.error?.message,
    );
  }

  return cleanHints([
    ...speakers,
    ...(team.data ?? []).map((member) => member.full_name),
    ...(clients.data ?? []).flatMap((c) => [c.name, c.contact_name]),
  ]);
}

/** Unique hints both engines accept, in the given order. */
export function cleanHints(names: Array<string | null>): Array<string> {
  const cleaned = names
    .map((name) =>
      (name ?? "")
        .replace(/[<>{}[\]\\]/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(
      (name) =>
        name.length > 1 &&
        name.length <= MAX_HINT_CHARS &&
        name.split(" ").length <= MAX_HINT_WORDS,
    );
  return [...new Set(cleaned)].slice(0, MAX_HINTS);
}
