import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { findTriggeredAlerts } from "./triggeredAlerts";
import { triggeredAlertsCase } from "./triggeredAlertsCases.test-fixture";

const TODAY = new Date(2026, 11, 11, 12);

describe("findTriggeredAlerts characterization", () => {
  it("fires the same alerts for 4000 seeded tables", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 4000; seed++) {
      const c = triggeredAlertsCase(seed);
      const out = JSON.stringify(
        findTriggeredAlerts(c.alerts, c.records, c.settings, TODAY),
      );
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 10));
    }
    expect(digests.join(" ").match(/.{1,132}/g)).toMatchSnapshot();
  });
});
