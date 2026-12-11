import type {
  FlagKey,
  HealthInput,
  HealthResult,
  OverallStatus,
} from "./healthTypes";

type Penalty = { points: number; flags: Array<FlagKey> };

/** Score a client 0–100 from communication, ads performance and SEO, with its flags. */
export function calculateHealthScore(input: HealthInput): HealthResult {
  // Legacy 'performance' plus current service codes ppc_meta / ppc_google.
  const hasPerformance =
    input.services.includes("performance") ||
    input.services.includes("ppc_meta") ||
    input.services.includes("ppc_google");
  const hasSeo = input.services.includes("seo");
  const penalties = [
    communicationPenalty(input),
    hasPerformance ? performancePenalty(input) : NO_PENALTY,
    hasSeo ? seoPenalty(input.seoHistory) : NO_PENALTY,
  ];
  const lost = penalties.reduce((sum, p) => sum + p.points, 0);
  const score = Math.max(0, Math.min(100, 100 - lost));
  return {
    score,
    status: statusForScore(score),
    flags: penalties.flatMap((p) => p.flags),
  };
}

const NO_PENALTY: Penalty = { points: 0, flags: [] };

/** A sensitive or complaining client, or one we have not talked to in 30+ days. */
function communicationPenalty(input: HealthInput): Penalty {
  const penalty: Penalty = { points: 0, flags: [] };
  if (input.communicationStatus === "sensitive") {
    penalty.points += 20;
    penalty.flags.push("sensitive");
  } else if (input.communicationStatus === "complaint") {
    penalty.points += 50;
    penalty.flags.push("urgent_treatment");
  }
  const days = input.daysSinceLastCommunication;
  if (days !== null && days >= 45) {
    penalty.points += 20;
    penalty.flags.push("no_communication_45d");
  } else if (days !== null && days >= 30) {
    penalty.points += 10;
    penalty.flags.push("no_communication_30d");
  }
  return penalty;
}

/** A drop in results, worse when the campaign was not touched for 3+ days. */
function performancePenalty(input: HealthInput): Penalty {
  const penalty: Penalty = { points: 0, flags: [] };
  const drop = input.performanceChangePct; // negative = drop
  if (drop === null) {
    return penalty;
  }
  if (drop <= -45) {
    penalty.points += 30;
    penalty.flags.push("performance_sharp_drop");
  } else if (drop <= -30) {
    penalty.points += 20;
    penalty.flags.push("performance_significant_drop");
  } else if (drop <= -15) {
    penalty.points += 10;
    penalty.flags.push("performance_medium_drop");
  }
  const noTouch =
    input.daysSinceLastCampaignTouch !== null &&
    input.daysSinceLastCampaignTouch >= 3;
  if (noTouch && drop <= -30) {
    penalty.points += 10;
    penalty.flags.push("drop_no_action");
  } else if (noTouch) {
    penalty.flags.push("no_touch_campaign");
  }
  return penalty;
}

/** SEO that went down or stayed flat, and two months in a row without a rise. */
function seoPenalty(history: HealthInput["seoHistory"]): Penalty {
  const penalty: Penalty = { points: 0, flags: [] };
  if (history.length === 0) {
    return penalty;
  }
  if (history[0] === "down") {
    penalty.points += 25;
    penalty.flags.push("seo_down");
  } else if (history[0] === "stable") {
    penalty.points += 10;
    penalty.flags.push("seo_stable");
  }
  const last2 = history.slice(0, 2);
  if (last2.length === 2 && last2.every((s) => s !== "up")) {
    penalty.points += 30;
    penalty.flags.push("seo_no_up_2months");
  }
  return penalty;
}

/** Green from 80, yellow from 60, else red. */
function statusForScore(score: number): OverallStatus {
  if (score >= 80) {
    return "green";
  }
  if (score >= 60) {
    return "yellow";
  }
  return "red";
}
