import {
  readStatusFilters,
  statusFiltersMatch,
} from "../../../_shared/automation-status/filters.ts";
import { impliedStatusKind } from "../../../_shared/automation-status/triggers.ts";
import { checkCarmenScope } from "./carmen-scope.ts";
import {
  checkAddressed,
  checkKeyword,
  checkPinnedSource,
  checkSourceFilter,
} from "./message-filters.ts";
import { checkPhoneWhitelist } from "./phone-whitelist.ts";
import {
  noMatch,
  type TriggerConfig,
  type TriggerEvent,
  type TriggerMatch,
} from "./types.ts";

function isCarmenConfig(config: TriggerConfig): boolean {
  return Boolean(
    config.carmen_session_mode ||
    config.trigger_keyword ||
    config.end_keyword ||
    config.carmen_scope_mode,
  );
}

/** With an open Carmen session only the end keyword stops the match. */
function checkOpenSession(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch {
  if (config.end_keyword && data.message_text) {
    const endKw = String(config.end_keyword).toLowerCase();
    const msgText = String(data.message_text).toLowerCase();
    if (msgText.includes(endKw)) {
      return noMatch("carmen_session_ended");
    }
  }
  return { matches: true };
}

function checkSpecificPhones(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch | null {
  if (config.source_filter !== "specific_phones") {
    return null;
  }
  const allowedPhones: Array<string> = config.allowed_phones || [];
  if (allowedPhones.length === 0) {
    console.warn(
      "[TRIGGER] specific_phones selected but no phones configured — blocking",
    );
    return noMatch("specific_phones_none_configured");
  }
  const check = checkPhoneWhitelist(data, allowedPhones);
  if (!check.allowed) {
    console.warn("[TRIGGER] phone not in whitelist", {
      senderPhone: check.senderPhone,
      senderNorm: check.senderNorm,
      allowedNorm: check.allowedNorm,
    });
    return noMatch("specific_phones_not_allowed");
  }
  return null;
}

function statusMatches(config: TriggerConfig, data: TriggerEvent): boolean {
  return statusFiltersMatch(readStatusFilters(config), {
    ...data,
    status_kind: data.status_kind || impliedStatusKind(config.action_type),
  });
}

/** Whether a flow's trigger step accepts this event, and why not. */
export function validateFlowTriggerConfig(
  config: TriggerConfig | null | undefined,
  data: TriggerEvent | null | undefined,
  hasActiveCarmenSession?: boolean,
): TriggerMatch {
  const safeConfig = config || {};
  const safeData = data || {};
  const scopeResult = checkCarmenScope(safeConfig, safeData);
  if (scopeResult) {
    return scopeResult;
  }
  if (isCarmenConfig(safeConfig) && hasActiveCarmenSession) {
    return checkOpenSession(safeConfig, safeData);
  }
  const keywordConfig = safeConfig.trigger_keyword || safeConfig.keyword;
  const result =
    checkPinnedSource(safeConfig, safeData) ??
    (safeConfig.keyword_match === "addressed"
      ? checkAddressed(safeConfig, safeData)
      : checkKeyword(keywordConfig, safeData)) ??
    checkSourceFilter(safeConfig, safeData) ??
    (statusMatches(safeConfig, safeData) ? null : noMatch("status_mismatch")) ??
    checkSpecificPhones(safeConfig, safeData);
  return result ?? { matches: true };
}
