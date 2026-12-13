import { act, cleanup, render } from "@testing-library/react";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withTestQuery } from "@/test/withTestQuery";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { analyticsWorld } from "./analyticsDashboardWorld.test-fixture";
import { worldFetch } from "./analyticsDashboardNetwork.test-fixture";

// Day buckets and labels follow the local time zone, as in the browser.
process.env.TZ = "Asia/Jerusalem";

const COUNT = Number(process.env.CHAR_COUNT ?? 300);
const DIGEST =
  "f4d25b4e42fae6dce44c779c453596ec3b2cbcccebaf5cc4d22e57c77446d8c7";

const net = vi.hoisted(() => ({ fetch: null as null | typeof fetch }));

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient("https://example.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          (net.fetch as typeof fetch)(input as string, init),
      },
    }),
  };
});

vi.mock("recharts", async () => {
  const { rechartsStub } =
    await import("./analyticsDashboardRecharts.test-fixture");
  return rechartsStub;
});

afterEach(cleanup);

/** Render one seed's world until every query settles; return what it showed. */
async function renderSeed(seed: number): Promise<string> {
  const { props, tables } = analyticsWorld(seed);
  const calls: Array<string> = [];
  net.fetch = worldFetch(tables, calls);
  const view = render(withTestQuery(<AnalyticsDashboard {...props} />));
  for (let i = 0; i < 6; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }
  const html = view.container.innerHTML;
  cleanup();
  return JSON.stringify({ seed, calls: [...calls].sort(), html });
}

describe("AnalyticsDashboard characterization", () => {
  it(`renders ${COUNT} seeded worlds the same way`, async () => {
    const hash = createHash("sha256");
    const dump: Array<string> = [];
    for (let seed = 1; seed <= COUNT; seed++) {
      const out = await renderSeed(seed);
      hash.update(out);
      if (process.env.CHAR_DUMP) {
        dump.push(out);
      }
    }
    if (process.env.CHAR_DUMP) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(process.env.CHAR_DUMP, dump.join("\n"));
    }
    expect(hash.digest("hex")).toBe(DIGEST);
  }, 120_000);
});
