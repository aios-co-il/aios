import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { ShareSummaryDialog } from "./ShareSummaryDialog";
import { edit, send, settle } from "./share-summary/shareSteps.test-fixture";
import {
  fakeFetch,
  out,
  rng,
  seededWorld,
  state,
} from "./share-summary/shareWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    supabase: {
      from: (table: string) => w.fakeFrom(table),
      auth: {
        getSession: async () => ({ data: { session: w.state.world.session } }),
      },
    },
  };
});
vi.mock("@/lib/gmailConnection", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    fetchGmailConnection: async () => {
      w.out.log.push("gmail-check");
      return w.state.world.gmail;
    },
  };
});
vi.mock("@/lib/recordingFileUrl", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    openableRecordingUrl: async (path: string) => {
      w.out.log.push(`open ${path}`);
      if (w.state.world.docxFail === "open") {
        throw new Error("no file");
      }
      return `https://files.test/${path}`;
    },
  };
});
vi.mock("@/components/recordings/summaryShareLink", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    ensureSummaryShareLink: async (tenantId: string, id: string) => {
      w.out.log.push(`link ${tenantId} ${id}`);
      if (w.state.world.link === "throw") {
        throw new Error("link failed");
      }
      return w.state.world.link;
    },
    useSummaryShort: (id: string, open: boolean) => ({
      data: open ? w.state.world.short : undefined,
    }),
  };
});
vi.mock("@/hooks/useRecordReportDelivery", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    useRecordReportDelivery: () => ({
      mutate: (input: unknown) =>
        w.out.log.push(`delivery ${JSON.stringify(input)}`),
    }),
  };
});
vi.mock("@/components/report-sender/sendReportWhatsApp", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    sendReportWhatsApp: async (input: Record<string, unknown>) => {
      const file = input.file as Blob | undefined;
      w.out.log.push(
        `wa ${JSON.stringify({ ...input, file: file ? `blob:${file.size}` : undefined })}`,
      );
      const kind = file ? "file" : "text";
      if (w.state.world.waFail === kind) {
        throw new Error(`wa ${kind} failed`);
      }
      return { ok: true };
    },
  };
});
vi.mock("@/components/report-sender/useReportSenderChoice", async () => ({
  useReportSenderChoice: (
    await import("./share-summary/shareStubs.test-fixture")
  ).SENDER_CHOICE_HOOK,
}));
vi.mock("@/components/report-sender/ReportSenderPicker", async () => ({
  ReportSenderPicker: (await import("./share-summary/shareStubs.test-fixture"))
    .SenderPickerStub,
}));
vi.mock("@/components/recordings/GroupCombobox", async () => ({
  GroupCombobox: (await import("./share-summary/shareStubs.test-fixture"))
    .GroupComboboxStub,
}));
vi.mock("@/components/recordings/SummaryVersionPicker", async () => ({
  SummaryVersionPicker: (
    await import("./share-summary/shareStubs.test-fixture")
  ).VersionPickerStub,
}));
vi.mock("sonner", async () => {
  const w = await import("./share-summary/shareWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast err ${m}`),
    },
  };
});

const RUNS = Number(process.env.SHARE_RUNS ?? 500);
// Pinned on the pre-split ShareSummaryDialog.tsx (develop); the split must keep it.
const DIGEST =
  "2015e4250bc7a3b307fc62eaa5607be5f5e312a975036ba621b2d13ea16014ee";

beforeAll(() => {
  vi.stubGlobal("fetch", fakeFetch);
  vi.spyOn(console, "error").mockImplementation((...args: Array<unknown>) =>
    out.log.push(
      `console ${args.map((a) => (a instanceof Error ? a.message : String(a))).join(" ")}`,
    ),
  );
});

afterEach(() => {
  out.log = [];
});

/** The DOM with generated ids masked. */
function stableHtml(): string {
  return document.body.innerHTML.replace(/:r[0-9a-z]+:/g, ":r:");
}

/** Plays one seeded run and returns its hash. */
async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  out.log = [];
  const onOpenChange = (open: boolean) => out.log.push(`open-change ${open}`);
  render(
    withTestQuery(
      <ShareSummaryDialog
        open
        onOpenChange={onOpenChange}
        recording={state.world.recording}
        tenantId="t-1"
      />,
    ),
  );
  await settle();
  const trace: Array<unknown> = [stableHtml(), out.log.splice(0)];
  const rounds = 1 + Math.floor(r() * 2);
  for (let round = 0; round < rounds; round++) {
    const edits = Math.floor(r() * 9);
    for (let i = 0; i < edits; i++) {
      trace.push(edit(r));
    }
    trace.push(send());
    await settle();
    trace.push(out.log.splice(0), stableHtml());
  }
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("ShareSummaryDialog (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.SHARE_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
