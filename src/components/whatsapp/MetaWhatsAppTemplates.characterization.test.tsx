import { createHash } from "node:crypto";
import { cleanup, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestQueryHarness } from "@/test/withTestQuery";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { MetaWhatsAppTemplates } from "./MetaWhatsAppTemplates";
import {
  fakeTplInvoke,
  resetTpl,
  tpl,
} from "./templates/templates.test-fixture";
import { CREATE_FLOWS } from "./templates/templatesCreateFlows.test-fixture";
import { EDGE_FLOWS } from "./templates/templatesEdgeFlows.test-fixture";
import {
  type Flow,
  LIST_FLOWS,
  busy,
  settle,
  stableHtml,
  trace,
} from "./templates/templatesFlows.test-fixture";
import { SEND_FLOWS } from "./templates/templatesSendFlows.test-fixture";

const out = vi.hoisted(() => ({ toasts: [] as Array<string> }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (name: string, options: { body: Record<string, unknown> }) =>
        fakeTplInvoke(name, options),
    },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: string) => out.toasts.push(`ok ${m}`),
    error: (m: string) => out.toasts.push(`err ${m}`),
  },
}));

const FLOWS = [...LIST_FLOWS, ...SEND_FLOWS, ...CREATE_FLOWS, ...EDGE_FLOWS];

beforeAll(stubRadixPointer);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Runs one flow and returns the digest of its calls, toasts and DOM. */
async function digestOf(flow: Flow): Promise<string> {
  resetTpl(flow.script);
  trace.html = [];
  out.toasts = [];
  const confirms = [...(flow.confirms ?? [])];
  const asked: Array<string> = [];
  vi.spyOn(window, "confirm").mockImplementation((text) => {
    asked.push(String(text));
    return confirms.shift() ?? false;
  });
  const { queryClient, wrapper: Wrapper } = createTestQueryHarness();
  busy.now = () => queryClient.isMutating() + queryClient.isFetching() > 0;
  const invalidated: Array<string> = [];
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async (f) => {
    invalidated.push(JSON.stringify(f));
  });
  const user = userEvent.setup({ delay: null });
  render(
    <Wrapper>
      <MetaWhatsAppTemplates
        tenantId="t-1"
        integrationId="i-1"
        displayPhone="+972 77 2"
      />
    </Wrapper>,
  );
  const loading = stableHtml();
  await waitFor(() =>
    expect(document.body.textContent).not.toContain("טוען תבניות"),
  );
  await settle();
  const first = stableHtml();

  await flow.steps(user);
  await settle();

  const state = {
    loading,
    first,
    last: stableHtml(),
    trace: trace.html,
    calls: tpl.calls,
    toasts: out.toasts,
    invalidated,
    asked,
  };
  return createHash("sha256").update(JSON.stringify(state)).digest("hex");
}

describe("MetaWhatsAppTemplates characterization", () => {
  it("keeps the same calls, toasts and DOM for each flow", async () => {
    const digests: Array<string> = [];
    for (const flow of FLOWS) {
      digests.push(`${flow.name}: ${(await digestOf(flow)).slice(0, 16)}`);
      cleanup();
    }
    expect(digests).toMatchSnapshot();
  }, 180000);
});
