import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { MetaWhatsAppWarming } from "./MetaWhatsAppWarming";
import {
  fakeWarmInvoke,
  resetWarm,
  warm,
} from "./warming/warming.test-fixture";
import {
  BASIC_FLOWS,
  type Flow,
  settle,
} from "./warming/warmingFlows.test-fixture";
import { LAUNCH_FLOWS } from "./warming/warmingLaunchFlows.test-fixture";

const FLOWS = [...BASIC_FLOWS, ...LAUNCH_FLOWS];

const out = vi.hoisted(() => ({ toasts: [] as Array<string> }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown> }) =>
        fakeWarmInvoke(name, options),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => out.toasts.push(`ok ${m}`),
    error: (m: string) => out.toasts.push(`err ${m}`),
    message: (m: string) => out.toasts.push(`msg ${m}`),
  },
}));

beforeAll(stubRadixPointer);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The container's markup with React's per-render ids masked. */
function stableHtml(container: HTMLElement): string {
  return container.innerHTML.replace(/:r[0-9a-z]+:/g, ":id:");
}

/** Runs one flow and returns the digest of its calls, toasts and DOM. */
async function digestOf(flow: Flow): Promise<string> {
  resetWarm(flow.script);
  out.toasts = [];
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: () => void) => {
    queueMicrotask(fn);
    return 0;
  }) as typeof setTimeout);
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  const invalidated: Array<string> = [];
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async (f) => {
    invalidated.push(JSON.stringify(f));
  });
  const user = userEvent.setup({ delay: null });
  const { container } = render(
    <Wrapper>
      <MetaWhatsAppWarming tenantId="t-1" integrationId="i-1" {...flow.props} />
    </Wrapper>,
  );
  await settle();
  const first = stableHtml(container);

  await flow.steps(user);
  await settle();

  const state = {
    first,
    last: stableHtml(container),
    calls: warm.calls,
    toasts: out.toasts,
    invalidated,
  };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("MetaWhatsAppWarming characterization", () => {
  it("keeps the same calls, toasts and DOM for each flow", async () => {
    const digests: Array<string> = [];
    for (const flow of FLOWS) {
      digests.push(`${flow.name}: ${(await digestOf(flow)).slice(0, 16)}`);
      cleanup();
    }
    expect(digests).toMatchSnapshot();
  }, 120000);
});
