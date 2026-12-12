// Characterization of how the worker reads a job's media: which links count as the
// project's private uploads, which hosts are allowed, and where readMedia fetches from.
// The digest pins the outcome of 600 seeded inputs, so moving this code cannot change it.
import { createHash } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import {
  assertMediaUrl,
  privateStorageObject,
  readMedia,
  storedObject,
} from "../src/media-source.ts";

const DIGEST =
  "9446c06d5f7f2dcfe1a9f2d6fcb18e1859540d1bcd5b63d0f7812ac98fe4eefc";
const TENANT = "11111111-1111-1111-1111-111111111111";
const PROJECTS = ["https://proj.supabase.co", "https://api.aios.co.il"];
const HOSTS = [
  "proj.supabase.co",
  "api.aios.co.il",
  "other.supabase.co",
  "cdn.example.com",
  "169.254.169.254",
  "evil.aios.co.il",
  "evilsupabase.co",
];
const PATHS = [
  "/storage/v1/object/public/entity-attachments/",
  "/storage/v1/object/sign/entity-attachments/",
  "/storage/v1/object/public/brand-assets/",
  "/media/",
  "/",
];
const FILES = [
  `${TENANT}/a.png`,
  `${TENANT}/workshop/x/1793_carmen%20logo.png`,
  `${TENANT}/../b.png`,
  "other/c.png",
  "%E0%A4%A.png",
  `${TENANT}/d.mp4?token=abc`,
];

function rng(seed: number) {
  let state = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T>(list: ReadonlyArray<T>): T => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return list[state % list.length];
  };
}

function inputFor(seed: number) {
  const pick = rng(seed);
  const kind = pick(["link", "link", "path", "junk"] as const);
  if (kind === "path") {
    return pick([`${TENANT}/s.png`, `${TENANT}/../s.png`, "x/s.png", ""]);
  }
  if (kind === "junk") {
    return pick([null, undefined, 42, "not a url", "ftp://proj.supabase.co/a"]);
  }
  const scheme = pick(["https://", "https://", "http://"]);
  return `${scheme}${pick(HOSTS)}${pick(PATHS)}${pick(FILES)}`;
}

async function outcome<T>(run: () => T | Promise<T>) {
  try {
    return { ok: await run() };
  } catch (error) {
    return { error: (error as Error).message };
  }
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test("media reads keep their seeded outcomes", async () => {
  vi.stubEnv("SUPABASE_URL", PROJECTS[0]);
  vi.stubEnv("PUBLIC_API_URL", PROJECTS[1]);
  vi.stubEnv("MEDIA_URL_HOSTS", " cdn.example.com, ");
  const lines: Array<string> = [];
  for (let seed = 0; seed < 600; seed++) {
    const input = inputFor(seed);
    const calls: Array<string> = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(`fetch ${url}`);
      return new Response(seed % 7 ? "web" : "nope", {
        status: seed % 7 ? 200 : 404,
      });
    });
    const db = {
      download: async (bucket: string, path: string) => {
        calls.push(`download ${bucket} ${path}`);
        return new TextEncoder().encode("stored");
      },
    };
    const read = await outcome(async () =>
      new TextDecoder().decode(await readMedia(db, TENANT, input, "creative")),
    );
    lines.push(
      JSON.stringify([
        String(input),
        privateStorageObject(input),
        privateStorageObject(input, [PROJECTS[0]]),
        storedObject(input, "creative"),
        await outcome(() => assertMediaUrl(input)),
        await outcome(() => assertMediaUrl(input, ["cdn.example.com"])),
        read,
        calls,
      ]),
    );
  }
  const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
  expect(digest).toBe(DIGEST);
});
