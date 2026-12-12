/**
 * Characterization test for EntityTaskCard: seeded tasks and props, clicks on
 * the card, the edit button and the complete button, with the DOM and every
 * callback hashed into one digest.
 */
import { createHash } from "node:crypto";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EntityTaskCard } from "./EntityTaskCard";
import {
  rng,
  seededCardProps,
} from "./entity-card/entityCardWorld.test-fixture";

const RUNS = Number(process.env.CARD_RUNS ?? 3000);
const DIGEST =
  "5a3c5f06098fe54b27c2b73456391654d2a4a391a411750b51ead88be68c7a58";

function playRun(seed: number): string {
  const r = rng(seed);
  const log: Array<string> = [];
  const props = seededCardProps(r);
  const { container, rerender } = render(
    <EntityTaskCard
      {...props}
      onEdit={() => log.push("edit")}
      onToggleComplete={(done) => log.push(`toggle ${String(done)}`)}
    />,
  );
  const trace: Array<unknown> = [container.innerHTML];
  const clickable = [
    container.firstElementChild,
    ...Array.from(container.querySelectorAll("button")),
  ];
  for (const el of clickable) {
    if (el) {
      fireEvent.click(el);
      trace.push(log.splice(0));
    }
  }
  const next = seededCardProps(r);
  rerender(
    <EntityTaskCard
      {...next}
      onEdit={() => log.push("edit 2")}
      onToggleComplete={(done) => log.push(`toggle 2 ${String(done)}`)}
    />,
  );
  trace.push(container.innerHTML);
  cleanup();
  return createHash("sha256").update(JSON.stringify(trace)).digest("hex");
}

describe("EntityTaskCard (characterization)", () => {
  it("renders the seeded cards to the pinned digest", () => {
    const all = createHash("sha256");
    for (let i = Number(process.env.CARD_FROM ?? 0); i < RUNS; i++) {
      const h = playRun(i * 7919 + 1);
      if (process.env.CHAR_DUMP) {
        process.stdout.write(`run ${i} ${h}\n`);
      }
      all.update(h);
    }
    expect(all.digest("hex")).toBe(DIGEST);
  }, 600_000);
});
