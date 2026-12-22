import { createHash } from "node:crypto";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { scrubSupabaseFunctionHosts } from "@/test/scrubSupabaseHosts";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import {
  fakeFetch,
  invokeMakeApi,
  MAKE_CASES,
  fakeRpc,
  makeBuilder,
  mk,
  rec,
} from "./make-scenario/makeScenarioSettings.test-fixture";
import { MakeScenarioSettings } from "./MakeScenarioSettings";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: makeBuilder,
    rpc: fakeRpc,
    functions: { invoke: invokeMakeApi },
  },
}));
vi.mock("sonner", () => ({
  toast: {
    success: (m: unknown) => rec("toast.success", m),
    error: (m: unknown) => rec("toast.error", m),
  },
}));
vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (...a: Array<unknown>) => rec("copy", a),
}));

/** Stable host in characterization logs (env differs in CI). */
function scrubLog(log: typeof mk.log) {
  return Object.fromEntries(
    Object.entries(log).map(([key, lines]) => [
      key,
      lines.map(scrubSupabaseFunctionHosts),
    ]),
  ) as typeof mk.log;
}

/** Lets queries, mutations and the 5-second refresh settle. */
async function flush() {
  await act(async () => {
    for (let i = 0; i < 8; i++) {
      await new Promise((res) => setTimeout(res, 0));
    }
  });
}

/** The button holding the given text. */
function byText(t: string | RegExp): HTMLElement {
  return screen.getByText(t).closest("button") as HTMLElement;
}

/** Performs one named step of a case. */
async function step(user: ReturnType<typeof userEvent.setup>, name: string) {
  const actions: Record<string, () => Promise<void>> = {
    openPicker: async () => {
      await flush();
      await flush();
      await user.click(byText("בחר סנריו מ-Make.com"));
    },
    searchLeads: () =>
      user.type(screen.getByPlaceholderText("חפש לפי שם..."), "lea"),
    pickLeads: () => user.click(screen.getByText(/Leads \(#12\)/)),
    typeScenario: () =>
      user.type(
        screen.getByPlaceholderText("הזן את ה-Scenario ID מ-Make.com"),
        "5",
      ),
    save: () => user.click(byText("שמור הגדרות")),
    sync: () => user.click(byText("סנכרן עם תאריכים")),
    run: () => user.click(byText("הרץ סנריו")),
    tableSync: () => user.click(byText("סנכרן עכשיו")),
    copy: () =>
      user.click(
        document.querySelector("input[readonly] + button") as HTMLElement,
      ),
  };
  await actions[name]();
}

stubRadixPointer();
const realSetTimeout = globalThis.setTimeout;

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0));
  vi.stubGlobal("fetch", fakeFetch);
  vi.stubGlobal("setTimeout", ((fn: () => void, ms?: number) =>
    realSetTimeout(fn, ms === 5000 ? 0 : ms)) as typeof setTimeout);
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("MakeScenarioSettings characterization", () => {
  it.each(MAKE_CASES)("$name", async ({ c, steps }) => {
    mk.c = c;
    mk.log = {};
    const qc = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const invalidate = qc.invalidateQueries.bind(qc);
    qc.invalidateQueries = ((f?: Parameters<typeof invalidate>[0]) => {
      rec("inval", f?.queryKey);
      return invalidate(f);
    }) as typeof qc.invalidateQueries;
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={qc}>
        <MakeScenarioSettings
          table={c.table}
          onSync={() => rec("onSync", 1)}
          isSyncing={false}
        />
      </QueryClientProvider>,
    );
    await flush();
    const pages = [document.body.innerHTML];
    for (const name of steps) {
      await step(user, name);
      await flush();
      pages.push(document.body.innerHTML);
    }
    const html = pages.map((p) =>
      scrubSupabaseFunctionHosts(
        p
          .replace(/(:r[0-9a-z]+:|«r[0-9a-z]+»)/g, "ID")
          .replace(/radix-[^"\s]+/g, "radix"),
      ),
    );
    const digest = createHash("sha256")
      .update(JSON.stringify(html))
      .digest("hex")
      .slice(0, 16);
    cleanup();
    expect({ digest, log: scrubLog(mk.log) }).toMatchSnapshot();
  });
});
