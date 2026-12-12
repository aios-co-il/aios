import { createHash } from "node:crypto";
import { cleanup, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Table, TableBody, TableRow } from "@/components/ui/table";
import { LeadCells, SalesCells } from "./GoalResultCells";
import { goalResultCase } from "./goalResultCellsCases.test-fixture";

/** Renders one seeded row of sales and lead cells and hashes it. */
function digestOf(seed: number): string {
  const c = goalResultCase(seed);
  const { container } = render(
    <Table>
      <TableBody>
        <TableRow>
          <SalesCells
            figures={c.sales}
            format={c.format}
            withValue={c.withValue}
            split={c.split}
          />
          <LeadCells figures={c.leads} format={c.format} split={c.leadSplit} />
        </TableRow>
      </TableBody>
    </Table>,
  );
  const out = container.innerHTML;
  cleanup();
  return createHash("sha256").update(out).digest("hex").slice(0, 10);
}

describe("GoalResultCells characterization", () => {
  it("renders the same cells for 1500 seeded rows", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 1500; seed++) {
      digests.push(digestOf(seed));
    }
    expect(digests.join(" ").match(/.{1,132}/g)).toMatchSnapshot();
  }, 120_000);
});
