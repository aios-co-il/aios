/**
 * Characterization test for SignedSignatureReview: seeded signed documents,
 * signers and backend answers, then seeded searches, links and page clicks,
 * with the DOM, backend calls, toasts and invalidations hashed into one digest.
 */
import { createHash } from "node:crypto";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { InvalidateQueryFilters } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { SignedSignatureReview } from "./SignedSignatureReview";
import {
  out,
  pick,
  rng,
  seededWorld,
  state,
} from "./signed-review/reviewWorld.test-fixture";

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: {
    from: (await import("./signed-review/reviewNetwork.test-fixture")).fakeFrom,
  },
}));
vi.mock("@/hooks/useSignatureDocumentUrl", async () => {
  const w = await import("./signed-review/reviewWorld.test-fixture");
  return {
    useSignatureDocumentUrl: (path: string) => w.state.world.urls[path],
  };
});
vi.mock("@/components/signatures/SignatureDocumentViewer", async () => ({
  SignatureDocumentViewer: (
    await import("./signed-review/reviewStubs.test-fixture")
  ).ViewerStub,
}));
vi.mock("@/components/signatures/SignaturePageNavigation", async () => ({
  SignaturePageNavigation: (
    await import("./signed-review/reviewStubs.test-fixture")
  ).PageNavStub,
}));
vi.mock("sonner", async () => {
  const w = await import("./signed-review/reviewWorld.test-fixture");
  return {
    toast: {
      success: (m: string) => w.out.log.push(`toast ok ${m}`),
      error: (m: string) => w.out.log.push(`toast error ${m}`),
    },
  };
});

const RUNS = Number(process.env.REVIEW_RUNS ?? 500);
const STEPS = 10;
const DIGEST =
  "dc9892ba322a822cddba42dd6e259a050a3b534cbdeaa813507bcfa60bf227ef";

type R = () => number;

function clickOne(r: R, list: Array<HTMLElement>): string {
  if (list.length === 0) {
    return "none";
  }
  const el = pick(r, list);
  const disabled = (el as HTMLButtonElement).disabled ? "disabled" : "ok";
  return `${disabled}:${fireEvent.click(el)}`;
}

function step(r: R): string {
  const roll = r();
  if (roll < 0.45) {
    const input = document.body.querySelector("input");
    if (!input) {
      return "type:none";
    }
    const value = pick(r, ["", "ד", "דנ", "ab%_,", "  גמ  ", "zz"]);
    fireEvent.change(input, { target: { value } });
    return `type:${value}`;
  }
  const buttons = Array.from(document.body.querySelectorAll("button"));
  if (roll < 0.8) {
    return `link:${clickOne(
      r,
      buttons.filter((b) => !b.dataset.testid),
    )}`;
  }
  if (roll >= 0.9) {
    const held = out.held.splice(0);
    held.forEach((release) => release());
    return `release:${held.length}`;
  }
  return `page:${clickOne(
    r,
    buttons.filter((b) => b.dataset.testid?.startsWith("page-")),
  )}`;
}

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

async function playRun(seed: number): Promise<string> {
  const r = rng(seed);
  state.world = seededWorld(r);
  out.log = [];
  out.held = [];
  const w = state.world;
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const invalidate = queryClient.invalidateQueries.bind(queryClient);
  queryClient.invalidateQueries = ((filters?: InvalidateQueryFilters) => {
    out.log.push(`invalidate ${JSON.stringify(filters?.queryKey)}`);
    return invalidate(filters);
  }) as typeof queryClient.invalidateQueries;
  render(
    <QueryClientProvider client={queryClient}>
      <SignedSignatureReview
        doc={w.doc as never}
        signers={w.signers as never}
        tenantId={w.tenantId}
      />
    </QueryClientProvider>,
  );
  await settle();
  const trace: Array<unknown> = [document.body.innerHTML, out.log.splice(0)];
  for (let i = 0; i < STEPS; i++) {
    trace.push(step(r));
    await settle();
    trace.push(out.log.splice(0), document.body.innerHTML);
  }
  cleanup();
  queryClient.clear();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("SignedSignatureReview (characterization)", () => {
  it("plays the seeded runs to the pinned digest", async () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.REVIEW_FROM ?? 0); i < RUNS; i++) {
      const h = await playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
