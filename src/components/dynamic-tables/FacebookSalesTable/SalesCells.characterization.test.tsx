import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { salesCellsCase } from "./salesCellsCases.test-fixture";
import { SalesCells } from "./SalesCells";

/** The row markup of one seeded case. */
function markup(seed: number): string {
  const c = salesCellsCase(seed);
  return renderToStaticMarkup(
    <table>
      <tbody>
        <tr>
          <SalesCells {...c} />
        </tr>
      </tbody>
    </table>,
  );
}

describe("SalesCells characterization", () => {
  it("renders the same cells for 3000 seeded cases", () => {
    const hash = createHash("sha256");
    const distinct = new Set<string>();
    for (let seed = 1; seed <= 3000; seed++) {
      const out = markup(seed);
      distinct.add(out);
      hash.update(out);
    }
    expect({
      digest: hash.digest("hex"),
      distinct: distinct.size,
    }).toMatchSnapshot();
  });

  it("renders seed 7 as before", () => {
    expect(markup(7)).toMatchSnapshot();
  });
});
