/**
 * Characterization test for SummaryViewerDialog: seeded recordings, props
 * and backend answers, then seeded clicks, typing, shortcut keys, held saves,
 * regenerated summaries and re-renders, with every DOM state, request,
 * invalidation and toast hashed into one pinned digest.
 */
import { createHash } from "node:crypto";
import {
  QueryClient,
  QueryClientProvider,
  type InvalidateQueryFilters,
} from "@tanstack/react-query";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SummaryViewerDialog } from "./SummaryViewerDialog";
import {
  out,
  pick,
  rng,
  seededProps,
  seededRecording,
  world,
} from "./summary-viewer/viewerWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./summary-viewer/viewerFakes.test-fixture"))
    .fakeSupabase,
}));
vi.mock("@/hooks/useRegenerateRecordingSummary", async () => ({
  useRegenerateRecordingSummary: (
    await import("./summary-viewer/viewerFakes.test-fixture")
  ).useRegenerateFake,
}));
vi.mock("@/lib/recordingFileUrl", async () => ({
  openRecordingFile: (await import("./summary-viewer/viewerFakes.test-fixture"))
    .openRecordingFileFake,
}));
vi.mock("@/components/ReplyMarkdown/ReplyMarkdown", async () => ({
  ReplyMarkdown: (await import("./summary-viewer/viewerStubs.test-fixture"))
    .MarkdownStub,
}));
vi.mock("@/components/recordings/ShareSummaryDialog", async () => ({
  ShareSummaryDialog: (
    await import("./summary-viewer/viewerStubs.test-fixture")
  ).ShareStub,
}));
vi.mock("@/components/ui/dialog", async () => {
  const s = await import("./summary-viewer/viewerStubs.test-fixture");
  return {
    Dialog: s.DialogStub,
    DialogContent: s.Box,
    DialogHeader: s.Box,
    DialogTitle: s.Box,
    DialogDescription: s.Box,
  };
});
vi.mock("sonner", async () => {
  const w = await import("./summary-viewer/viewerWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast error ${m}`),
    },
  };
});

const RUNS = Number(process.env.VIEWER_RUNS ?? 600);
const STEPS = 14;
const DIGEST =
  "3337ae465c22c3340c89e9f1df623a047aef58250fe5f6308399e88111b655bb";

type R = () => number;
type Props = ReturnType<typeof seededProps>;

function viewer(p: Props) {
  return (
    <SummaryViewerDialog
      open={p.open}
      onOpenChange={(open) => out.log.push(`open ${open}`)}
      recording={p.recording}
      tenantId="t-1"
      recordingIds={p.recordingIds}
      onSaved={p.hasSaved ? (md) => out.log.push(`saved ${md}`) : undefined}
    />
  );
}

async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const KEYS = [
  { key: "Enter", ctrlKey: true },
  { key: "Enter", metaKey: true },
  { key: "Enter" },
  { key: "Escape" },
  { key: "a", ctrlKey: true },
];

function step(
  r: R,
  props: Props,
  rerender: (p: Props) => void,
  n: number,
): string {
  const roll = r();
  const area = document.body.querySelector("textarea");
  if (roll < 0.4) {
    const all = Array.from(document.body.querySelectorAll("button"));
    const save = all.filter((b) => b.textContent === "שמור");
    // While editing, aim at save often enough that saves (and their errors) happen.
    const buttons = area && save.length > 0 && r() < 0.5 ? save : all;
    const el = pick(r, buttons);
    if (!el) {
      return "click:none";
    }
    fireEvent.click(el);
    return `click:${el.dataset.testid ?? el.textContent}:${el.disabled}`;
  }
  if (roll < 0.55 || (area && roll < 0.62)) {
    const value = pick(r, ["", "## חדש", "טקסט", "## תקציר\nשורה"]);
    if (area) {
      fireEvent.change(area, { target: { value } });
    }
    return `type:${Boolean(area)}:${value}`;
  }
  if (roll < 0.68) {
    const key = pick(r, KEYS);
    const kept = area ? fireEvent.keyDown(area, key) : "none";
    return `key:${JSON.stringify(key)}:${kept}`;
  }
  if (roll < 0.76) {
    const held = out.held.splice(0);
    held.forEach((release) => release());
    return `release:${held.length}`;
  }
  if (roll < 0.84) {
    const md = pick(r, ["## מחדש", ""]);
    act(() => world.regenerated?.(md));
    return `regenerated:${md}`;
  }
  const kind = pick(r, ["toggle", "same-id", "new", "summary"]);
  const next =
    kind === "toggle"
      ? { ...props, open: !props.open }
      : kind === "same-id"
        ? { ...props, recording: { ...props.recording } }
        : kind === "summary"
          ? {
              ...props,
              recording: { ...props.recording, summary_md: "## עודכן" },
            }
          : { ...props, recording: seededRecording(r, n) };
  rerender(next);
  return `rerender:${kind}`;
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  let props = seededProps(r, 0);
  out.log = [];
  out.held = [];
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = ((filters?: InvalidateQueryFilters) => {
    out.log.push(`invalidate ${JSON.stringify(filters?.queryKey)}`);
    return invalidate(filters);
  }) as typeof queryClient.invalidateQueries;
  function wrap(p: Props) {
    return (
      <QueryClientProvider client={queryClient}>
        {viewer(p)}
      </QueryClientProvider>
    );
  }
  const view = render(wrap(props));
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    const s = step(
      r,
      props,
      (p) => {
        props = p;
        view.rerender(wrap(p));
      },
      i + 1,
    );
    await settle();
    trace.push(s, out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  queryClient.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SummaryViewerDialog (characterization)", () => {
  beforeAll(() => {
    vi.spyOn(console, "error").mockImplementation((...args: Array<unknown>) => {
      out.log.push(`console ${String(args[0])}`);
    });
  });
  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.VIEWER_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
