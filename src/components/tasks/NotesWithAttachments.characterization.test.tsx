import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NotesWithAttachments } from "./NotesWithAttachments";
import { settle, step } from "./notes-attachments/notesSteps.test-fixture";
import {
  Harness,
  out,
  rng,
  seededAttachments,
  seededProps,
} from "./notes-attachments/notesWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("./notes-attachments/notesWorld.test-fixture");
  return { supabase: { storage: { from: (b: string) => w.fakeBucket(b) } } };
});
vi.mock("@/hooks/useCurrentTenant", async () => {
  const w = await import("./notes-attachments/notesWorld.test-fixture");
  return { useCurrentTenant: () => ({ tenantId: w.who.tenantId }) };
});
vi.mock("@/lib/clipboardFiles", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/clipboardFiles")>();
  const w = await import("./notes-attachments/notesWorld.test-fixture");
  return {
    ...real,
    claimClipboardPaste: () => {
      const claimed = w.out.r() < 0.8;
      w.out.log.push(`claim ${claimed}`);
      return claimed;
    },
  };
});
vi.mock("sonner", async () => {
  const w = await import("./notes-attachments/notesWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast err ${m}`),
    },
  };
});

const RUNS = Number(process.env.NOTES_RUNS ?? 400);
const STEPS = 14;
// Pinned on the pre-split NotesWithAttachments.tsx (develop); the split must keep it.
const DIGEST =
  "c45fc70e710d6bf785a55f16a2f44673715e066baf3c9bed2e7124c4bb368448";

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T09:00:00Z") });
  vi.spyOn(window, "open").mockImplementation((url) => {
    out.log.push(`window.open ${String(url)}`);
    return null;
  });
  vi.spyOn(console, "error").mockImplementation((e: unknown) =>
    out.log.push(`console ${JSON.stringify(e)}`),
  );
});

afterAll(() => {
  vi.useRealTimers();
});

/** Plays one seeded run and returns its hash. */
async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  out.r = r;
  out.log = [];
  const rest = seededProps(r);
  const { container } = render(
    <Harness
      initial={seededAttachments(r)}
      rest={rest}
      Notes={NotesWithAttachments as never}
    />,
  );
  await settle();
  const trace: Array<unknown> = [container.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(container, r));
    await settle();
    trace.push(out.log.splice(0), container.innerHTML);
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("NotesWithAttachments (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.NOTES_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
