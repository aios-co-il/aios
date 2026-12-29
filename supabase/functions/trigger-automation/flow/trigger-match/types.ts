import type {
  readStatusFilters,
  statusFiltersMatch,
} from "../../../_shared/automation-status/filters.ts";

/** The filters stored on a flow trigger or on a legacy automation. */
export type TriggerConfig = NonNullable<
  Parameters<typeof readStatusFilters>[0]
> & {
  action_type?: string | null;
  allowed_phones?: Array<string>;
  carmen_allowed_group_id?: string;
  carmen_allowed_group_ids?: Array<string>;
  carmen_allowed_phones?: Array<string>;
  carmen_connection_user_id?: string;
  carmen_scope_mode?: string;
  carmen_session_mode?: string | boolean;
  connection_user_id?: string;
  end_keyword?: string;
  excluded_group_ids?: Array<string>;
  facebook_form_id?: string;
  group_id?: string;
  keyword?: string;
  keyword_match?: string;
  mention_phones?: string;
  selected_group_ids?: Array<string>;
  source_filter?: string;
  tag_id?: string;
  trigger_keyword?: string;
};

/** Message and session fields used by trigger matching. */
export type TriggerEvent = Parameters<typeof statusFiltersMatch>[1] & {
  _carmen_session_id?: string | null;
  _carmen_session_ended?: boolean;
  connection_user_id?: string | null;
  contact_type?: string;
  facebook_form_id?: string | null;
  group_id?: string | null;
  group_chat_id?: string | null;
  message_text?: string;
  phone?: string | null;
  sender_phone?: string | null;
  tags?: Array<unknown>;
};

export interface TriggerMatch {
  matches: boolean;
  reason?: string;
}

export function noMatch(reason: string): TriggerMatch {
  return { matches: false, reason };
}

/** The group ids a message carries (`group_id`, `group_chat_id`). */
export function messageGroupIds(data: TriggerEvent): Array<string> {
  return [data.group_id, data.group_chat_id].filter((id): id is string =>
    Boolean(id),
  );
}
