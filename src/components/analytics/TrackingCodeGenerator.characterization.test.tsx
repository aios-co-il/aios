import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import { TrackingCodeGenerator } from "./TrackingCodeGenerator";
import { trackingWorld } from "./trackingCodeWorld.test-fixture";

stubRadixPointer();
Element.prototype.scrollIntoView = () => {};

const COUNT = Number(process.env.CHAR_COUNT ?? 120);
const DIGEST =
  "175d0c8deba5587591385b930d85decdaaa6bbddfd2ab02571adf4af9c5edb28";

const state = vi.hoisted(() => ({ log: [] as Array<string>, copy: true }));

vi.mock("@/lib/copyToClipboard", () => ({
  copyToClipboard: async (text: string, message: string) => {
    state.log.push(`copy ${message} ${text}`);
    return state.copy;
  },
}));

vi.mock("sonner", () => ({
  toast: { error: (text: string) => state.log.push(`toast.error ${text}`) },
}));

afterEach(cleanup);

/** The page's markup, with Radix's generated ids masked. */
function snapshot(label: string) {
  const html = document.body.innerHTML.replace(/radix-[^"\s]+/g, "radix-id");
  state.log.push(`${label} ${html}`);
}

/** Let effects and the copy promise finish. */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }
}

/** Run one seed's flow and return everything it showed and called. */
async function runSeed(seed: number): Promise<string> {
  const world = trackingWorld(seed);
  state.log = [];
  state.copy = world.copyWorks;
  const user = userEvent.setup();
  render(
    <TrackingCodeGenerator
      clients={world.clients}
      trackingConfigs={world.configs}
      isCreating={world.isCreating}
      onCreateConfig={(data) =>
        state.log.push(`create ${JSON.stringify(data)}`)
      }
      onViewDashboard={
        world.withViewHandler
          ? (clientId) => state.log.push(`view ${clientId}`)
          : undefined
      }
    />,
  );
  snapshot("initial");
  const newButton = screen.getByRole("button", { name: "קוד מעקב חדש" });
  if (world.openDialog && !newButton.hasAttribute("disabled")) {
    await user.click(newButton);
    if (world.pickClient) {
      await user.click(screen.getByRole("combobox"));
      await user.click(
        screen.getByRole("option", { name: world.pickClient.name }),
      );
    }
    if (world.domain) {
      await user.type(screen.getByPlaceholderText("example.com"), world.domain);
    }
    snapshot("dialog");
    const create = screen.getByRole("button", { name: /^(צור קוד מעקב|יוצר)/ });
    if (world.create && !create.hasAttribute("disabled")) {
      await user.click(create);
    }
    await settle();
    snapshot("after-create");
    if (screen.queryByRole("dialog")) {
      await user.keyboard("{Escape}");
      await settle();
      snapshot("closed");
    }
  }
  if (world.copyIndex >= 0) {
    const copies = screen.getAllByRole("button", { name: /העתק|הועתק/ });
    await user.click(copies[world.copyIndex]);
    await settle();
    snapshot("copied");
  }
  if (world.viewIndex >= 0) {
    const views = screen.getAllByRole("button", { name: "צפה בדשבורד" });
    await user.click(views[world.viewIndex]);
  }
  cleanup();
  return JSON.stringify({ seed, log: state.log });
}

describe("TrackingCodeGenerator characterization", () => {
  it(`runs ${COUNT} seeded flows the same way`, async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.example");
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
    vi.unstubAllEnvs();
    expect(hash.digest("hex")).toBe(DIGEST);
  }, 300_000);
});
