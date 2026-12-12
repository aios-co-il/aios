import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { goalPanelCase } from "./goalPanelCases.test-fixture";
import { goalPanels } from "./goalPanels";

describe("goalPanels characterization", () => {
  it("builds the same panels for 3000 seeded inputs", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 3000; seed++) {
      const out = JSON.stringify(goalPanels(goalPanelCase(seed)));
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 12));
    }
    expect(digests.join(" ").match(/.{1,130}/g)).toMatchSnapshot();
  });
});
