import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  accumulateAdsRow,
  finishScope,
  newScopeAccumulator,
  reportCampaignRowKey,
} from "./scopeAccumulator";
import { scopeRowsCase } from "./scopeAccumulatorCases.test-fixture";

describe("scopeAccumulator characterization", () => {
  it("adds up the same scope for 3000 seeded row lists", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 3000; seed++) {
      const rows = scopeRowsCase(seed);
      const acc = newScopeAccumulator();
      for (const row of rows) {
        accumulateAdsRow(acc, row);
      }
      const out = JSON.stringify([
        finishScope(acc),
        rows.map((row) => reportCampaignRowKey(row.tableId, row.data)),
      ]);
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 10));
    }
    expect(digests.join(" ").match(/.{1,132}/g)).toMatchSnapshot();
  });
});
