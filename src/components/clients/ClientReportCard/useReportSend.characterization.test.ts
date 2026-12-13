/**
 * Characterization test for sending a report from the client card: seeded
 * forms, share links, captures and delivery results, with every phase,
 * toast, delivery call and recorded delivery hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, renderHook } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { useReportSend } from "./useReportSend";
import type { ReportSendForm } from "./useReportSendForm";
import {
  log,
  pick,
  rng,
  seedOutcomes,
  seededForm,
  show,
  world,
} from "./reportSendWorld.test-fixture";

vi.mock("sonner", async () => {
  const w = await import("./reportSendWorld.test-fixture");
  return {
    toast: {
      error: (m: unknown) => w.log(`toast.error ${w.show(m)}`),
      success: (m: unknown) => w.log(`toast.success ${w.show(m)}`),
    },
  };
});
vi.mock("react-router-dom", async () => {
  const w = await import("./reportSendWorld.test-fixture");
  return { useNavigate: () => (p: unknown) => w.log(`navigate ${w.show(p)}`) };
});
vi.mock("@/hooks/useTenantPath", () => ({
  useTenantPath: () => ({ buildPath: (p: string) => `/t/acme${p}` }),
}));
vi.mock("@/hooks/useRecordReportDelivery", async () => {
  const w = await import("./reportSendWorld.test-fixture");
  return {
    useRecordReportDelivery: () => ({
      mutate: (v: unknown) => w.log(`record ${w.show(v)}`),
    }),
  };
});
vi.mock("./deliverReport", async () => {
  const w = await import("./reportSendWorld.test-fixture");
  return {
    deliverReport: async (a: unknown) => {
      w.log(`deliver ${w.show(a)}`);
      for (let i = 0; i < 4; i++) {
        await new Promise((done) => setTimeout(done, 0));
      }
      return w.world.results;
    },
  };
});
vi.mock("./reportSendToasts", async (importOriginal) => {
  const w = await import("./reportSendWorld.test-fixture");
  const real = await importOriginal<typeof import("./reportSendToasts")>();
  return {
    ...real,
    toastChannelResult: (
      res: unknown,
      copy: { title: string },
      go: () => void,
    ) => {
      w.log(`channel ${w.show(res)} ${copy.title}`);
      go();
    },
  };
});

const RUNS = Number(process.env.SEND_RUNS ?? 1500);
const DIGEST =
  "eebaee4d7ce81f0d2ff34eceba54ded3b64af9f69a7ce3ee01376400b3969360";

/** Lets React render outside act: the phases show between the awaited steps. */
async function ticks(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await new Promise((done) => setTimeout(done, 0));
  }
}

beforeAll(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", false);
  vi.spyOn(console, "error").mockImplementation((...a: Array<unknown>) =>
    log(`console.error ${a.map(String).join(" ")}`),
  );
});
afterAll(() => {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  vi.restoreAllMocks();
});

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  world.log.length = 0;
  const form = seededForm(r);
  seedOutcomes(r);
  const target = {
    kind: pick(r, ["dashboard", "table"] as const),
    id: pick(r, ["d1", "t9"]),
    name: pick(r, ["מכירות", "Leads"]),
  };
  const tenantId = pick(r, ["ten1", "ten2"]);
  const clientId = pick(r, ["c1", "c2"]);
  const clientName = pick(r, [null, "דנה", "Acme"]);
  const shareUrl = pick(r, [null, "", "https://share/x", "https://share/y"]);
  const { result } = renderHook(() => {
    const hook = useReportSend({
      target,
      tenantId,
      clientId,
      clientName,
      form: form as unknown as ReportSendForm,
      shareUrl,
      capture: async () => {
        log("capture");
        await ticks();
        if (world.captureFails === "error") {
          throw new Error("canvas");
        }
        if (world.captureFails === "string") {
          throw "tainted";
        }
        return new Blob(["img"], { type: "image/png" });
      },
    });
    log(`render ${hook.phase}`);
    return hook;
  });
  const sends = 1 + Math.floor(r() * 2);
  for (let i = 0; i < sends; i++) {
    await result.current.send();
    await ticks();
  }
  const trace = [show(target), world.log.splice(0), result.current.phase];
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("useReportSend (characterization)", () => {
  it("runs the seeded sends to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.SEND_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
