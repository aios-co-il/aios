import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  languageCounts,
  shownRank,
  storedAhrefsRanks,
  tableQueries,
  top20Rows,
  trackedKeywordMatches,
} from "./gscQueries";
import { gscQueriesCase } from "./gscQueriesCases.test-fixture";

describe("gscQueries characterization", () => {
  it("returns the same rows for 3000 seeded inputs", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 3000; seed++) {
      const c = gscQueriesCase(seed);
      const out = JSON.stringify([
        languageCounts(c.queries),
        tableQueries(c.queries, c.view),
        c.queries.map((q) => shownRank(q, c.view.rankOpts)),
        trackedKeywordMatches(c.tracked, c.queries),
        top20Rows(c.queries),
        storedAhrefsRanks(c.tracked, c.ahrefs),
      ]);
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 10));
    }
    expect(digests.join(" ").match(/.{1,132}/g)).toMatchSnapshot();
  });
});
