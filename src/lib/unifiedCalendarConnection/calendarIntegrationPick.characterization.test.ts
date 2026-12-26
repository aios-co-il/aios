import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getUnifiedCallbackUrl } from "./callbackUrl";
import {
  isCalendarCandidate,
  pickBestCalendarIntegration,
  rankCalendarCandidate,
} from "./calendarIntegrationPick";
import {
  CALLBACK_PATH_SEEDS,
  integrationGridCase,
} from "./calendarIntegrationPick.characterization.test-fixture";

describe("calendarIntegrationPick characterization", () => {
  it("matches develop digest for 500 seeded integration grids", () => {
    const digests: Array<string> = [];
    for (let seed = 1; seed <= 500; seed++) {
      const integrations = integrationGridCase(seed);
      const pick = pickBestCalendarIntegration(integrations);
      const out = JSON.stringify({
        pick: pick?.type ?? null,
        ranks: integrations.map((i) => ({
          t: i.type,
          r: rankCalendarCandidate(i),
          c: isCalendarCandidate(i),
        })),
      });
      digests.push(createHash("sha256").update(out).digest("hex").slice(0, 10));
    }
    expect(digests.join(" ").match(/.{1,132}/g)).toMatchSnapshot();
  });
});

describe("getUnifiedCallbackUrl characterization", () => {
  it("matches develop callback paths for fixed browser locations", () => {
    const digests: Array<string> = [];
    for (const path of CALLBACK_PATH_SEEDS) {
      window.history.replaceState(null, "", path);
      const url = getUnifiedCallbackUrl().toString();
      digests.push(createHash("sha256").update(url).digest("hex").slice(0, 12));
    }
    expect(digests.join(" ")).toMatchSnapshot();
  });
});
