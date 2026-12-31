import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  html,
  settle,
} from "@/components/forms/edit-client/editClientUi.test-fixture";
import { stubRadixPointer } from "@/test/stubRadixPointer";
import {
  keywordsTableCase,
  kt,
  rec,
  useFakeRelevance,
} from "./keywords-table/keywordsTableCases.test-fixture";
import { SeoKeywordsTable } from "./SeoKeywordsTable";

const fake = vi.hoisted<{ c: Parameters<typeof useFakeRelevance>[0] }>(() => ({
  c: { forceRelevant: [], forceIrrelevant: [] },
}));
vi.mock("@/hooks/useSeoKeywordRelevance", () => ({
  useSeoKeywordRelevance: (_key: unknown, opts: { readOnly?: boolean }) =>
    useFakeRelevance(fake.c, !!opts.readOnly),
}));
vi.mock("sonner", () => ({
  toast: { success: (m: unknown) => rec("toast", m) },
}));
stubRadixPointer();

/** Renders one seeded table, clicks seeded controls and hashes every shot. */
async function digestOf(seed: number): Promise<string> {
  const c = keywordsTableCase(seed);
  fake.c = c;
  kt.log = [];
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  render(
    <SeoKeywordsTable
      {...c.props}
      onLangFilterChange={(l) => rec("lang", l)}
      onMarkRelevant={(k) => rec("onMarkRelevant", k)}
    />,
  );
  await settle();
  const shots = [html()];
  for (const pick of c.clicks) {
    const targets = [...document.querySelectorAll("button, [role=tab]")].filter(
      (el) => !("disabled" in el && el.disabled),
    );
    if (targets.length === 0) {
      break;
    }
    const el = targets[Math.floor(pick * targets.length)];
    shots.push("click " + (el.textContent ?? ""));
    await user.click(el);
    await settle();
    shots.push(html());
  }
  cleanup();
  const state = JSON.stringify({ shots, log: kt.log });
  return createHash("sha256").update(state).digest("hex").slice(0, 12);
}

describe("SeoKeywordsTable characterization", () => {
  it("renders and reacts the same for 120 seeded tables", async () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 120; seed++) {
      digests.push(seed + ":" + (await digestOf(seed)));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  }, 300_000);
});
