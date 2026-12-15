import { z } from "zod";

const text = z.string().optional().catch(undefined);

const credential = z.object({ repo: text }).catch({});

/** Metadata fields consumed by the GitHub credential panel. */
export function readCredentialMetadata(value: unknown) {
  return credential.parse(value);
}
