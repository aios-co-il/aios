import type { CarmenAutomationConfig } from "../../carmen-config.ts";
import { samePhone } from "../same-phone.ts";
import type { TurnFacts } from "./automation-ranking.ts";

/** How well the step's scope mode fits this chat. */
export function scopeScore(
  cfg: CarmenAutomationConfig,
  facts: TurnFacts,
): number {
  const mode = cfg.carmen_scope_mode || "all";
  if (facts.isGroup) {
    if (mode === "specific_group" && groupListed(cfg, facts)) {
      return 100;
    }
    if (mode === "specific_group") {
      return 40;
    } // group-mode but this chat isn't listed
    // Open-member-groups automation is usable in ANY group Carmen sits in —
    // above a generic 'all' automation, below an explicit group match.
    if (cfg.carmen_open_member_groups === true) {
      return 30;
    }
    if (mode === "all") {
      return 20;
    }
    // specific_phone in a group context → unusable
    return -50;
  }
  const allowedPhones: Array<string> = Array.isArray(cfg.carmen_allowed_phones)
    ? cfg.carmen_allowed_phones.map((p) => String(p).replace(/\D/g, ""))
    : [];
  if (
    mode === "specific_phone" &&
    facts.phoneDigits &&
    allowedPhones.some((p) => samePhone(p, facts.phoneDigits))
  ) {
    return 100;
  }
  if (mode === "specific_phone") {
    return 40;
  }
  if (mode === "all") {
    return 20;
  }
  // specific_group in a 1:1 context → unusable
  return -50;
}

/** Whether this group chat is on the step's allowed list. */
function groupListed(cfg: CarmenAutomationConfig, facts: TurnFacts): boolean {
  const allowedGroups =
    Array.isArray(cfg.carmen_allowed_group_ids) &&
    cfg.carmen_allowed_group_ids.length > 0
      ? cfg.carmen_allowed_group_ids
      : cfg.carmen_allowed_group_id
        ? [cfg.carmen_allowed_group_id]
        : Array.isArray(cfg.carmen_allowed_groups)
          ? cfg.carmen_allowed_groups
          : [];
  return allowedGroups.some(
    (g) => g === facts.chatId || (facts.chatIdBare && g === facts.chatIdBare),
  );
}
