import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FLAG_LABELS,
  OVERALL_STATUS_CONFIG,
  calculateHealthScore,
  getEffectiveStatus,
  type HealthInput,
} from "./healthScore";

describe("calculateHealthScore", () => {
  it("scores a quiet, healthy client green", () => {
    expect(calculateHealthScore(input({}))).toEqual({
      score: 100,
      status: "green",
      flags: [],
    });
  });

  it("stacks communication, performance and SEO penalties", () => {
    const result = calculateHealthScore(
      input({
        communicationStatus: "complaint",
        daysSinceLastCommunication: 50,
        services: ["ppc_meta", "seo"],
        performanceChangePct: -50,
        daysSinceLastCampaignTouch: 4,
        seoHistory: ["down", "stable"],
      }),
    );

    expect(result).toEqual({
      score: 0,
      status: "red",
      flags: [
        "urgent_treatment",
        "no_communication_45d",
        "performance_sharp_drop",
        "drop_no_action",
        "seo_down",
        "seo_no_up_2months",
      ],
    });
  });

  it("keeps every result across the input grid", () => {
    const lines: Array<string> = [];
    for (const communicationStatus of [
      null,
      "normal",
      "sensitive",
      "complaint",
    ] as const) {
      for (const daysSinceLastCommunication of [null, 10, 30, 45]) {
        for (const services of [
          [],
          ["performance"],
          ["ppc_google", "seo"],
          ["seo"],
        ]) {
          for (const performanceChangePct of [null, 0, -15, -30, -45]) {
            for (const daysSinceLastCampaignTouch of [null, 1, 3]) {
              for (const seoHistory of SEO_HISTORIES) {
                const result = calculateHealthScore({
                  communicationStatus,
                  daysSinceLastCommunication,
                  services,
                  performanceChangePct,
                  daysSinceLastCampaignTouch,
                  seoHistory,
                });
                lines.push(
                  `${result.score}|${result.status}|${result.flags.join(",")}|${getEffectiveStatus(result)}`,
                );
              }
            }
          }
        }
      }
    }

    expect(lines).toHaveLength(6720);
    expect(
      createHash("sha256").update(lines.join("\n")).digest("hex"),
    ).toMatchSnapshot();
  });
});

describe("display helpers", () => {
  it("labels every flag and status", () => {
    expect(Object.keys(FLAG_LABELS)).toHaveLength(13);
    expect(OVERALL_STATUS_CONFIG.red).toBeDefined();
  });
});

const SEO_HISTORIES: Array<HealthInput["seoHistory"]> = [
  [],
  ["up"],
  ["stable"],
  ["down"],
  ["up", "stable"],
  ["stable", "down"],
  ["down", "down", "up"],
];

/** A health input with no signals, overridden per case. */
function input(overrides: Partial<HealthInput>): HealthInput {
  return {
    communicationStatus: null,
    daysSinceLastCommunication: null,
    services: [],
    performanceChangePct: null,
    daysSinceLastCampaignTouch: null,
    seoHistory: [],
    ...overrides,
  };
}
