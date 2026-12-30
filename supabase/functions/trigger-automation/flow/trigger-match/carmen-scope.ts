import { TENANT_LEADS_SCOPE } from "../../../_shared/carmen-config.ts";
import { checkPhoneWhitelist } from "./phone-whitelist.ts";
import {
  messageGroupIds,
  noMatch,
  type TriggerConfig,
  type TriggerEvent,
  type TriggerMatch,
} from "./types.ts";

function allowedGroupIds(config: TriggerConfig): Array<string> {
  if (
    Array.isArray(config.carmen_allowed_group_ids) &&
    config.carmen_allowed_group_ids.length > 0
  ) {
    return config.carmen_allowed_group_ids;
  }
  return config.carmen_allowed_group_id ? [config.carmen_allowed_group_id] : [];
}

function checkSpecificGroup(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch | null {
  const allowed = allowedGroupIds(config);
  if (allowed.length === 0) {
    console.warn(
      "[CARMEN SCOPE] specific_group configured but no group IDs set — blocking",
    );
    return noMatch("carmen_scope_no_group_configured");
  }
  const groupCandidates = messageGroupIds(data);
  if (
    groupCandidates.length === 0 ||
    !allowed.some((id: string) => groupCandidates.includes(id))
  ) {
    return noMatch("carmen_scope_group_mismatch");
  }
  return null;
}

function checkSpecificPhone(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch | null {
  // A group message is never checked against a phone whitelist: group scoping
  // is a separate automation, so this one quietly does not match.
  if (data.group_id || data.group_chat_id || data.contact_type === "group") {
    return noMatch("carmen_scope_phone_ignored_in_group");
  }
  const allowedPhones: Array<string> = config.carmen_allowed_phones || [];
  if (allowedPhones.length === 0) {
    console.warn(
      "[CARMEN SCOPE] specific_phone configured but no phones listed — blocking",
    );
    return noMatch("carmen_scope_no_phones_configured");
  }
  const check = checkPhoneWhitelist(data, allowedPhones);
  if (!check.allowed) {
    console.warn("[CARMEN SCOPE] phone not in whitelist", {
      senderPhone: check.senderPhone,
      senderNorm: check.senderNorm,
      allowedNorm: check.allowedNorm,
    });
    return noMatch("carmen_scope_phone_not_allowed");
  }
  return null;
}

function checkScopeMode(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch | null {
  const scopeMode = config.carmen_scope_mode;
  if (scopeMode === "specific_group") {
    return checkSpecificGroup(config, data);
  }
  if (scopeMode === "specific_phone") {
    return checkSpecificPhone(config, data);
  }
  // A sales agent answers its leads from the gateway webhook (lead-agent/), never as a flow.
  if (scopeMode === TENANT_LEADS_SCOPE) {
    return noMatch("carmen_scope_tenant_leads");
  }
  if (scopeMode === "private_only" && (data.group_id || data.group_chat_id)) {
    return noMatch("carmen_scope_private_only_but_group");
  }
  return null;
}

/**
 * Carmen's scope (group, phone, private only, connection). It runs before the
 * session bypass, so an open session never answers outside its scope.
 */
export function checkCarmenScope(
  config: TriggerConfig,
  data: TriggerEvent,
): TriggerMatch | null {
  const scopeMode = config.carmen_scope_mode;
  if (!scopeMode || scopeMode === "all") {
    return null;
  }
  const scopeResult = checkScopeMode(config, data);
  if (scopeResult) {
    return scopeResult;
  }
  if (
    config.carmen_connection_user_id &&
    data.connection_user_id &&
    config.carmen_connection_user_id !== data.connection_user_id
  ) {
    return noMatch("carmen_scope_connection_mismatch");
  }
  return null;
}
