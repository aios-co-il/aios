import { writeFile } from "node:fs/promises";
import { readMedia } from "../media-source.ts";
import type { SupabaseRest } from "../supabaseRest.ts";

export const BUCKET = "creative-video";

/** Download a tenant file to `fileBase` with the extension its bytes show. */
export async function materialize(
  db: Pick<SupabaseRest, "download">,
  tenantId: string,
  path: string,
  fileBase: string,
) {
  // A private upload (an entity-attachments link, such as the logo or the user's own picture) is
  // read with the worker's key, like the film's own files, from the tenant's folder only.
  const bytes = await readMedia(db, tenantId, path, BUCKET);
  const file = `${fileBase}.${sniffExt(bytes)}`;
  await writeFile(file, bytes);
  return file;
}

/**
 * What the film is made of, read from the database for the run's tenant: every scene with a clip
 * in order with their current clip and voice, and the newest music bed. run.input only
 * says the aspect, so a hand-written run cannot point the worker at other files.

/** The file type from its first bytes (png, jpg, webp, wav, svg, mp3, mp4), else "bin". */
function sniffExt(bytes: Uint8Array) {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) {
    return "png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    return "jpg";
  }
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46) {
    return bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42
      ? "webp"
      : "wav";
  }
  if (/^\s*<(\?xml|svg)/i.test(new TextDecoder().decode(bytes.slice(0, 64)))) {
    return "svg";
  }
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    return "mp3";
  }
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    return "mp3";
  }
  if (
    bytes.length > 11 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return "mp4";
  }
  return "bin";
}
