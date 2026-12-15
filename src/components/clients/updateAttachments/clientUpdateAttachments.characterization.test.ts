/**
 * Characterization test for client update attachment storage: seeded files,
 * owners and storage/table outcomes through every exported call, with every
 * Supabase call, console line and result hashed into one digest.
 */
import { createHash } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  removeClientUpdateAttachmentFiles,
  signAttachmentOpenUrl,
  signAttachmentPreviews,
  uploadClientUpdateAttachments,
} from "./clientUpdateAttachments";
import { log, pick, rng, world } from "./attachmentsWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./attachmentsWorld.test-fixture")).fakeSupabase,
}));

const RUNS = Number(process.env.ATTACH_RUNS ?? 1500);
const DIGEST =
  "a3d790c457bf6e4520eb6f8e447d0a173d49c2dcb676ffc6efcc35f5bad07e9d";

const NAMES = [
  "a.pdf",
  "ת.HEIC",
  "x.csv",
  "noext",
  "b.jpeg",
  "c.exe",
  "d.docx",
];
const TYPES = ["", "application/pdf", "image/png", "text/html", "text/csv"];
const ERR = { message: "boom" };

beforeAll(() => {
  vi.spyOn(crypto, "randomUUID").mockImplementation(
    () =>
      `00000000-0000-4000-8000-${String(++world.uuid).padStart(12, "0")}` as `${string}-${string}-${string}-${string}-${string}`,
  );
  vi.spyOn(console, "error").mockImplementation((...a: Array<unknown>) =>
    log(`console.error ${JSON.stringify(a.map(String))}`),
  );
  vi.spyOn(console, "warn").mockImplementation((...a: Array<unknown>) =>
    log(`console.warn ${JSON.stringify(a)}`),
  );
});
afterAll(() => {
  vi.restoreAllMocks();
});

function seedOutcomes(r: () => number, n: number, paths: Array<string>): void {
  world.outcomes = Array.from({ length: n }, () =>
    pick(r, [
      { error: null },
      { error: null },
      { error: ERR },
      { data: null, error: null },
      {
        data: paths.slice(0, Math.floor(r() * (paths.length + 1))).map((p) => ({
          path: p,
          signedUrl: pick(r, [`https://s/${p}`, null, ""]),
        })),
        error: null,
      },
      { data: { signedUrl: pick(r, ["https://one", ""]) }, error: null },
      { data: { signedUrl: "https://e" }, error: ERR },
    ]),
  );
}

async function settle(p: Promise<unknown>): Promise<string> {
  try {
    return `ok ${JSON.stringify(await p)}`;
  } catch (e) {
    return `throw ${e instanceof Error ? e.message : JSON.stringify(e)}`;
  }
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.log.length = 0;
  world.uuid = 0;
  const trace: Array<unknown> = [];
  for (let step = 0; step < 3; step++) {
    const paths = Array.from(
      { length: Math.floor(r() * 4) },
      (_, i) => `t/c/u/${i}.pdf`,
    );
    seedOutcomes(r, 8, paths);
    const kind = Math.floor(r() * 4);
    let result: string;
    if (kind === 0) {
      const owner = {
        id: pick(r, ["u1", "u2"]),
        tenant_id: pick(r, ["t1", "t2"]),
        client_id: pick(r, ["c1", "c2"]),
      };
      const files = Array.from(
        { length: Math.floor(r() * 4) },
        (_, i) =>
          new File(["x".repeat(Math.floor(r() * 9))], `${i}${pick(r, NAMES)}`, {
            type: pick(r, TYPES),
          }),
      );
      result = await settle(uploadClientUpdateAttachments(owner, files));
    } else if (kind === 1) {
      result = await settle(removeClientUpdateAttachmentFiles(paths));
    } else if (kind === 2) {
      result = await settle(signAttachmentPreviews(paths));
    } else {
      result = await settle(
        signAttachmentOpenUrl({
          id: "a1",
          file_name: pick(r, ["f.pdf", "ש.docx"]),
          mime_type: pick(r, ["application/pdf", "text/csv", "image/png"]),
          size_bytes: 3,
          storage_path: pick(r, ["t/c/u/1.pdf", "t/c/u/2.csv"]),
        }),
      );
    }
    trace.push(kind, result, world.log.splice(0), world.outcomes.length);
  }
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("client update attachments (characterization)", () => {
  it("runs the seeded calls to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.ATTACH_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
