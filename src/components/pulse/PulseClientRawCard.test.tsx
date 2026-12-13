// Characterization of PulseClientRawCard: seeded cards are rendered, every
// button is clicked, and the digest of the HTML and the callback counts is
// pinned on the card as it was before the split into raw-card/.
import { cleanup, fireEvent, render } from "@testing-library/react";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PulseClientRawCard } from "./PulseClientRawCard";
import { rawCardProps } from "./pulseRawCardWorld.test-fixture";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

const COUNT = Number(process.env.CHAR_COUNT ?? 300);
const DIGEST =
  "83ef979634b26554bddc57dae3b56b60a726fd1a390d4565750e9a94a0a4ed96";

beforeAll(() => {
  process.env.TZ = "Asia/Jerusalem";
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-12T10:00:00Z"));
});
afterEach(cleanup);

/** One seed: the card's HTML and what each click called. */
function runSeed(seed: number): string {
  const calls: Array<string> = [];
  const props = rawCardProps(seed);
  const { container } = render(
    <PulseClientRawCard
      {...props}
      onOpenClient={() => calls.push("open")}
      onCallLog={() => calls.push("call")}
    />,
  );
  const html = container.innerHTML;
  container.querySelectorAll("button").forEach((b, i) => {
    calls.push(`click${i}`);
    fireEvent.click(b);
  });
  cleanup();
  return JSON.stringify({ seed, html, calls });
}

describe("PulseClientRawCard", () => {
  it("renders seeded cards as before", () => {
    const lines = Array.from({ length: COUNT }, (_, i) => runSeed(i + 1));
    if (process.env.CHAR_DUMP) {
      writeFileSync(process.env.CHAR_DUMP, lines.join("\n"));
    }
    const digest = createHash("sha256").update(lines.join("\n")).digest("hex");
    expect(digest).toBe(DIGEST);
  });
});
