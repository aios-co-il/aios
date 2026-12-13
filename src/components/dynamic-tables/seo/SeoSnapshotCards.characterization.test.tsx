import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SeoSnapshotCards } from "./SeoSnapshotCards";
import { makeSnapshotCardsCase } from "./snapshot-cards/snapshotCardsCases.test-fixture";

describe("SeoSnapshotCards characterization", () => {
  it("renders the same cards for 600 seeded snapshots and keyword lists", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 600; seed++) {
      cleanup();
      const { container } = render(
        <SeoSnapshotCards {...makeSnapshotCardsCase(seed)} />,
      );
      const h = createHash("sha256").update(container.innerHTML).digest("hex");
      digests.push(seed + ":" + h.slice(0, 12));
    }
    expect(digests).toMatchSnapshot();
  });
});
