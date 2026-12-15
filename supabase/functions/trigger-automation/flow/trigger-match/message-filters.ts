import { messageGroupIds, noMatch, type TriggerMatch } from "./types.ts";

/** Facebook form, group and connection pinned on the trigger step. */
export function checkPinnedSource(config: any, data: any): TriggerMatch | null {
  if (
    config.facebook_form_id &&
    config.facebook_form_id !== data.facebook_form_id
  ) {
    return noMatch("facebook_form_id_mismatch");
  }
  if (config.group_id && !messageGroupIds(data).includes(config.group_id)) {
    return noMatch("group_id_mismatch");
  }
  if (
    config.connection_user_id &&
    config.connection_user_id !== data.connection_user_id
  ) {
    return noMatch("connection_user_id_mismatch");
  }
  return null;
}

/** Comma-separated keywords; the message must contain one of them. */
export function checkKeyword(
  keywordConfig: any,
  data: any,
): TriggerMatch | null {
  if (!keywordConfig) {
    return null;
  }
  if (!data.message_text) {
    return noMatch("keyword_no_message");
  }
  const keywords = String(keywordConfig)
    .split(",")
    .map((k: string) => k.trim().toLowerCase())
    .filter(Boolean);
  const msgText = String(data.message_text).toLowerCase();
  if (!keywords.some((kw: string) => msgText.includes(kw))) {
    return noMatch("keyword_mismatch");
  }
  return null;
}

function checkGroupLists(config: any, data: any): TriggerMatch | null {
  const groupCandidates = messageGroupIds(data);
  if (config.source_filter === "all_groups_except") {
    if (groupCandidates.length === 0) {
      return noMatch("source_filter_all_groups_except");
    }
    const excludedIds = config.excluded_group_ids || [];
    if (
      excludedIds.length > 0 &&
      excludedIds.some((id: string) => groupCandidates.includes(id))
    ) {
      return noMatch("group_excluded");
    }
  }
  if (config.source_filter === "multiple_groups") {
    if (groupCandidates.length === 0) {
      return noMatch("source_filter_multiple_groups");
    }
    const selectedIds = config.selected_group_ids || [];
    if (
      selectedIds.length > 0 &&
      !selectedIds.some((id: string) => groupCandidates.includes(id))
    ) {
      return noMatch("group_not_selected");
    }
  }
  return null;
}

/** The step's `source_filter` for groups and private chats. */
export function checkSourceFilter(config: any, data: any): TriggerMatch | null {
  if (config.source_filter === "group" && !data.group_id) {
    return noMatch("source_filter_group");
  }
  if (config.source_filter === "all_groups" && !data.group_id) {
    return noMatch("source_filter_all_groups");
  }
  const listResult = checkGroupLists(config, data);
  if (listResult) {
    return listResult;
  }
  if (config.source_filter === "private" && data.group_id) {
    return noMatch("source_filter_private");
  }
  return null;
}
