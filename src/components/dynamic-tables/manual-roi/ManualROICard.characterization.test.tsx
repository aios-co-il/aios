import { createHash } from "node:crypto";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { html } from "@/components/forms/edit-client/editClientUi.test-fixture";
import { ManualROICard } from "../ManualROICard";
import {
  roiCardCase,
  type RoiCardCase,
} from "./manualRoiCardCases.test-fixture";

const io = vi.hoisted(() => ({
  log: [] as Array<string>,
  invokeFails: false,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: async (name: string, options: unknown) => {
        io.log.push(`invoke:${name}:${JSON.stringify(options)}`);
        return { error: io.invokeFails ? { message: "boom" } : null };
      },
    },
  },
}));
vi.mock("sonner", () => ({
  toast: { error: (m: unknown) => io.log.push(`toast:${String(m)}`) },
}));

/** Saves waiting for the 600 ms debounce, by timer id. */
const pending = new Map<number, () => void>();
let nextId = 1_000_000;

beforeAll(() => {
  const realSet = window.setTimeout.bind(window);
  const realClear = window.clearTimeout.bind(window);
  vi.spyOn(window, "setTimeout").mockImplementation(((
    fn: () => void,
    ms?: number,
  ) => {
    if (ms === 600) {
      const id = nextId++;
      pending.set(id, fn);
      return id;
    }
    return realSet(fn, ms);
  }) as typeof window.setTimeout);
  vi.spyOn(window, "clearTimeout").mockImplementation(((id?: number) => {
    if (id !== undefined && pending.has(id)) {
      io.log.push("debounce:cleared");
      pending.delete(id);
      return;
    }
    realClear(id);
  }) as typeof window.clearTimeout);
});
afterAll(() => {
  vi.restoreAllMocks();
});

/** Fires the pending debounced saves and lets them finish. */
async function flush() {
  await act(async () => {
    const due = [...pending.values()];
    pending.clear();
    for (const fn of due) {
      fn();
    }
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
    }
  });
}

/** The card for a case, with these initial values. */
function card(c: RoiCardCase, closures: unknown, revenue: unknown) {
  /** The shared-link save function of the case. */
  async function saveFn(value: unknown) {
    io.log.push(`saveFn:${JSON.stringify(value)}`);
    if (c.saver === "fail") {
      throw new Error("denied");
    }
  }
  return (
    <ManualROICard
      tableId={c.tableId}
      spend={c.spend}
      leads={c.leads}
      currency={c.currency}
      initialClosures={closures as number | null | undefined}
      initialRevenue={revenue as number | null | undefined}
      readOnly={c.readOnly}
      saveFn={c.saver === "none" ? undefined : saveFn}
    />
  );
}

/** Runs one case and returns its shots and side-effect log. */
async function runCase(seed: number): Promise<string> {
  const c = roiCardCase(seed);
  io.log = [];
  io.invokeFails = c.invokeFails;
  const shots: Array<string> = [];
  const user = userEvent.setup({ delay: null, pointerEventsCheck: 0 });
  const view = render(card(c, c.closures, c.revenue));
  shots.push(html());
  if (c.open) {
    await user.click(screen.getByText("סיכום ROI ידני"));
    shots.push(html());
  }
  for (const [field, text] of c.typing) {
    const inputs = screen.queryAllByRole("spinbutton");
    const input = inputs[field === "closures" ? 0 : 1];
    if (input) {
      await user.clear(input);
      if (text) {
        await user.type(input, text);
      }
      shots.push(html());
    }
  }
  await flush();
  shots.push(html());
  if (c.refetch) {
    view.rerender(card(c, c.refetch[0], c.refetch[1]));
    await flush();
    shots.push(html());
  }
  cleanup();
  return JSON.stringify({ shots, log: io.log });
}

describe("ManualROICard characterization", () => {
  it("renders and saves the same for 250 seeded cases", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 250; seed++) {
      const out = await runCase(seed);
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 16));
    }
    expect(digests).toMatchSnapshot();
  }, 240000);
});
