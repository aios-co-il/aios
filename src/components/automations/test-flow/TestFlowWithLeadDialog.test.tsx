/**
 * Characterization test for the flow test dialog moved into test-flow/.
 * Generated on the old single-file dialog first, then run unchanged against
 * the split one: markup after every step, toasts, open changes and every
 * Supabase call and edge-function body (all scoped to the current tenant).
 */
import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { TestFlowWithLeadDialog } from "./TestFlowWithLeadDialog";
import { CASES } from "./testFlowCases.test-fixture";
import { html, settle, walkDialog } from "./testFlowSteps.test-fixture";
import { calls, world } from "./testFlowWorld.test-fixture";

const tenant = vi.hoisted(() => ({ id: "tenant-1" as string | undefined }));

vi.mock("@/integrations/supabase/client", async () => ({
  supabase: (await import("./testFlowWorld.test-fixture")).fakeSupabase,
}));
vi.mock("@/hooks/useCurrentTenant", () => ({
  useCurrentTenant: () => ({ tenantId: tenant.id }),
}));
vi.mock("@/hooks/use-toast", async () => {
  const fixture = await import("./testFlowWorld.test-fixture");
  return {
    useToast: () => ({
      toast: (t: unknown) => fixture.calls.push(`toast ${JSON.stringify(t)}`),
    }),
  };
});

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T09:30:00Z"));
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  });
});
afterAll(() => {
  vi.useRealTimers();
});

async function run(automationId = "auto-1", open = true) {
  calls.length = 0;
  world.invokes = 0;
  const steps: Array<string> = [];
  render(
    withTestQuery(
      <TestFlowWithLeadDialog
        open={open}
        onOpenChange={(next) => calls.push(`open ${next}`)}
        automationId={automationId}
        automationName="בדיקת זרימה"
      />,
    ),
  );
  await settle();
  steps.push(html());
  if (open) {
    await walkDialog(steps);
  }
  cleanup();
  const hash = createHash("sha256").update(JSON.stringify(steps)).digest("hex");
  return { hash, calls: [...calls] };
}

describe("TestFlowWithLeadDialog (split into test-flow/)", () => {
  for (const [name, w] of CASES) {
    it(name, async () => {
      world.current = w;
      tenant.id = "tenant-1";
      expect(await run()).toMatchSnapshot();
    });
  }
  it("no tenant", async () => {
    world.current = CASES[1][1];
    tenant.id = undefined;
    expect(await run()).toMatchSnapshot();
  });
  it("no automation id", async () => {
    world.current = CASES[0][1];
    tenant.id = "tenant-1";
    expect(await run("")).toMatchSnapshot();
  });
  it("closed", async () => {
    world.current = CASES[0][1];
    tenant.id = "tenant-1";
    expect(await run("auto-1", false)).toMatchSnapshot();
  });
});
