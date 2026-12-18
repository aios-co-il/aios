import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { withTestQuery } from "@/test/withTestQuery";
import { ImportAnalyticsDialog } from "./ImportAnalyticsDialog";
import {
  importWorld,
  seeded,
  type ImportWorld,
} from "./importAnalyticsWorld.test-fixture";
import { importFetch } from "./importAnalyticsNetwork.test-fixture";

// Imported days are local dates, as in the browser.
process.env.TZ = "Asia/Jerusalem";
stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

const COUNT = Number(process.env.CHAR_COUNT ?? 200);
const DIGEST =
  "0fe9b6cf886befa54b74049b15352e12c148a2e2c25ace22ccc3bb125c6cef98";

const state = vi.hoisted(() => ({
  fetch: null as null | typeof fetch,
  world: null as unknown,
  log: [] as Array<string>,
}));

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient("https://example.supabase.co", "test-key", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) =>
          (state.fetch as typeof fetch)(input as string, init),
      },
    }),
  };
});

vi.mock("papaparse", () => ({
  default: {
    parse: (
      file: File,
      options: {
        complete: (result: { data: Array<Record<string, string>> }) => void;
        error: (error: Error) => void;
      },
    ) => {
      const world = state.world as ImportWorld;
      state.log.push(`parse ${file.name}`);
      return world.parseFails
        ? options.error(new Error("bad csv"))
        : options.complete({ data: world.rows });
    },
  },
}));

vi.mock("sonner", () => ({
  toast: Object.fromEntries(
    ["success", "warning", "error"].map((kind) => [
      kind,
      (text: string) => state.log.push(`toast.${kind} ${text}`),
    ]),
  ),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Let pending requests and renders finish. */
async function settle(calls: Array<string>) {
  let stable = 0;
  let seen = -1;
  for (let i = 0; i < 400 && stable < 4; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    stable = calls.length === seen ? stable + 1 : 0;
    seen = calls.length;
  }
}

/** The dialog's markup, with Radix's generated ids masked. */
function snapshot(label: string) {
  const html = document.body.innerHTML.replace(/radix-[^"\s]+/g, "radix-id");
  state.log.push(`${label} ${html}`);
}

/** Run one seed's import flow and return everything it showed and sent. */
async function runSeed(seed: number): Promise<string> {
  const world = importWorld(seed);
  const calls: Array<string> = [];
  state.world = world;
  state.log = [];
  state.fetch = importFetch(world, calls);
  vi.spyOn(Math, "random").mockImplementation(seeded(world.randomSeed));
  const user = userEvent.setup();
  render(withTestQuery(<ImportAnalyticsDialog tenantId={world.tenantId} />));
  await user.click(screen.getByRole("button", { name: "ייבוא מ-GA" }));
  await settle(calls);
  if (world.clientChoice && screen.queryByRole("combobox")) {
    await user.click(screen.getByRole("combobox"));
    await user.click(
      screen.getByRole("option", { name: world.clientChoice.name }),
    );
  }
  const input = document.querySelector('input[type="file"]');
  await user.upload(
    input as HTMLInputElement,
    new File(["csv"], `report-${seed}.csv`, { type: "text/csv" }),
  );
  await settle(calls);
  snapshot("parsed");
  const importButton = screen.getByRole("button", { name: /^(ייבא|מייבא)/ });
  if (world.clickImport && !importButton.hasAttribute("disabled")) {
    await user.click(importButton);
    await settle(calls);
    snapshot("imported");
  }
  if (world.reopen) {
    await user.click(screen.getByRole("button", { name: "סגור" }));
    await user.click(screen.getByRole("button", { name: "ייבוא מ-GA" }));
    await settle(calls);
    snapshot("reopened");
  }
  cleanup();
  return JSON.stringify({ seed, calls, log: state.log });
}

/**
 * The dialog's import button leaves a failed import's promise unhandled.
 * Record those rejections in the log instead of failing the run.
 */
function recordUnhandledRejections() {
  const saved = process.listeners("unhandledRejection");
  process.removeAllListeners("unhandledRejection");
  process.on("unhandledRejection", (reason) => {
    state.log.push(`unhandled ${(reason as Error).message}`);
  });
  return () => {
    process.removeAllListeners("unhandledRejection");
    saved.forEach((listener) => process.on("unhandledRejection", listener));
  };
}

describe("ImportAnalyticsDialog characterization", () => {
  it(`imports ${COUNT} seeded files the same way`, async () => {
    const restore = recordUnhandledRejections();
    const hash = createHash("sha256");
    const dump: Array<string> = [];
    for (let seed = 1; seed <= COUNT; seed++) {
      const out = await runSeed(seed);
      hash.update(out);
      dump.push(out);
    }
    if (process.env.CHAR_DUMP) {
      const { writeFileSync } = await import("node:fs");
      writeFileSync(process.env.CHAR_DUMP, dump.join("\n"));
    }
    restore();
    expect(hash.digest("hex")).toBe(DIGEST);
  }, 300_000);
});
