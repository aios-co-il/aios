import { assertEquals } from "jsr:@std/assert@1";
import { describe, it } from "jsr:@std/testing/bdd";

import { SITE_SCHEMA_HASH } from "./schema-hash.ts";

const SCHEMA_DIR = new URL("../_shared/site/", import.meta.url);

describe("SITE_SCHEMA_HASH", () => {
  it("equals the hash of the schema folder", async () => {
    const actual = await hashSchemaFiles(SCHEMA_DIR);

    assertEquals(
      SITE_SCHEMA_HASH,
      actual,
      `_shared/site changed: set SITE_SCHEMA_HASH in site-feed/schema-hash.ts to ${actual}`,
    );
  });
});

/**
 * The hash landing-pages' `hashSchemaFiles` (site/src/lib/schema-copy.ts) takes of its copy: the
 * sorted paths of the non-test `.ts` files, each followed by its bytes, separated by NUL.
 */
async function hashSchemaFiles(dir: URL): Promise<string> {
  const files = (await listFiles(dir, ""))
    .filter(
      (file) => file.endsWith(".ts") && !/\.test(-fixture)?\.ts$/.test(file),
    )
    .sort();
  const encoder = new TextEncoder();
  const parts: Array<Uint8Array> = [];

  for (const file of files) {
    parts.push(encoder.encode(`${file}\0`));
    parts.push(await Deno.readFile(new URL(file, dir)));
    parts.push(encoder.encode("\0"));
  }

  const joined = new Uint8Array(
    parts.reduce((size, part) => size + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }

  const digest = await crypto.subtle.digest("SHA-256", joined);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/** Every file under `dir`, as paths from `dir` joined with `/`. */
async function listFiles(dir: URL, prefix: string): Promise<Array<string>> {
  const files: Array<string> = [];

  for await (const entry of Deno.readDir(new URL(prefix, dir))) {
    const path = `${prefix}${entry.name}`;
    if (entry.isDirectory) {
      files.push(...(await listFiles(dir, `${path}/`)));
    } else if (entry.isFile) {
      files.push(path);
    }
  }
  return files;
}
