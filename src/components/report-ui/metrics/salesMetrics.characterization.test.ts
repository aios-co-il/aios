import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { salesFiguresCase } from "./salesMetricsCases.test-fixture";
import { SALES_METRICS } from "./salesMetrics";

describe("SALES_METRICS characterization", () => {
  it("keeps every metric's settings", () => {
    const settings = Object.entries(SALES_METRICS).map(([name, m]) => ({
      name,
      key: m.key,
      label: m.label,
      icon: (m.icon as { displayName?: string }).displayName,
      format: m.format,
      goodWhen: m.goodWhen,
      scopes: m.scopes,
      hooks: ["available", "whyEmpty", "source", "money"].filter(
        (hook) => hook in m,
      ),
    }));
    expect(settings).toMatchSnapshot();
  });

  it("computes the same for 4000 seeded figures", () => {
    const hash = createHash("sha256");
    const distinct = new Set<string>();
    for (let seed = 1; seed <= 4000; seed++) {
      const f = salesFiguresCase(seed);
      const out = JSON.stringify(
        Object.values(SALES_METRICS).map((m) => [
          m.compute(f),
          m.available?.(f),
          m.whyEmpty?.(f),
          m.source?.(f),
          m.money?.(f),
        ]),
      );
      distinct.add(out);
      hash.update(out);
    }
    expect({
      digest: hash.digest("hex"),
      distinct: distinct.size,
    }).toMatchSnapshot();
  });
});
