// Characterization of the Workshop client card: the client's header, its SEO blocks and the new
// project buttons, over seeded block states. The digest pins 300 seeded renders, so moving this
// code cannot change it.
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { WorkshopClientCard } from "./WorkshopClientCard";

const DIGEST =
  "5253e8120c31f6bbf90e356d3109b2eb40fc2f47df5d82cbffba5f4f67c432e5";

const state = vi.hoisted(() => ({ card: {} as Record<string, unknown> }));
vi.mock("./useWorkshopClientCard", () => ({
  useWorkshopClientCard: () => state.card,
}));

function rng(seed: number) {
  let s = Math.imul(seed + 1, 2654435761) >>> 0;
  return <T,>(list: ReadonlyArray<T>): T => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return list[(s >>> 16) % list.length];
  };
}

function block<T>(pick: ReturnType<typeof rng>, values: ReadonlyArray<T>) {
  return {
    data: pick([undefined, null, ...values]),
    isLoading: pick([true, false]),
  };
}

function cardOf(pick: ReturnType<typeof rng>) {
  return {
    client: block(pick, [
      { name: "  ", website: null },
      { name: "דנטיק", website: " dentiq.co.il " },
      { name: null, website: "https://Example.com" },
      { name: "Acme", website: "HTTP://acme.test/x" },
    ]),
    sites: block(pick, [
      [],
      [{ id: "s1", site_url: "blog.test", site_name: " ", is_active: true }],
      [
        {
          id: "s2",
          site_url: "https://a.test",
          site_name: "בלוג",
          is_active: false,
        },
        { id: "s3", site_url: "b.test", site_name: null, is_active: null },
      ],
    ]),
    seoReport: block(pick, [{ month: "2026-11-15T12:00:00" }, { month: null }]),
    ranks: block(pick, [
      { projects: 2, keywords: 140 },
      { projects: 0, keywords: 0 },
    ]),
    gsc: block(pick, [
      {
        clicks: 12345,
        start: "2026-10-03T12:00:00",
        end: "2026-10-30T12:00:00",
      },
      { clicks: 0, start: "bad", end: "2026-11-02T12:00:00" },
      { clicks: 9, start: "2026-03-05T12:00:00", end: "2026-04-01T12:00:00" },
    ]),
    pbn: block(pick, [0, 7]),
  };
}

function runSeed(seed: number) {
  const pick = rng(seed);
  state.card = cardOf(pick);
  const started: Array<string> = [];
  const { container } = render(
    <WorkshopClientCard
      tenantId={pick(["t1", undefined])}
      clientId="c1"
      onNewProject={(department) => started.push(department)}
    />,
  );
  const buttons = [...container.querySelectorAll("button")];
  for (const button of buttons) {
    if (pick([true, false])) {
      fireEvent.click(button);
    }
  }
  const html = container.innerHTML;
  cleanup();
  return { html, started };
}

test("the client card stays the same over 300 seeded renders", () => {
  const hash = createHash("sha256");
  for (let seed = 0; seed < 300; seed++) {
    hash.update(JSON.stringify(runSeed(seed)));
  }
  expect(hash.digest("hex")).toBe(DIGEST);
});
