// ElevenLabs API basics shared by its sound calls: the base URL and the key header.
import type { FetchImpl } from "./types.ts";

export function elevenLabsBase() {
  return (
    process.env.ELEVENLABS_API_BASE || "https://api.elevenlabs.io"
  ).replace(/\/$/, "");
}

export function elevenLabsHeaders(apiKey: string | null | undefined) {
  if (!apiKey) {
    throw new Error("ELEVENLABS_API_KEY is required");
  }
  return { "xi-api-key": apiKey, "Content-Type": "application/json" };
}

/** The tenant's ElevenLabs key, and the fetch to call ElevenLabs with. */
export type Keyed = {
  apiKey: string | null | undefined;
  fetchImpl?: FetchImpl;
};
