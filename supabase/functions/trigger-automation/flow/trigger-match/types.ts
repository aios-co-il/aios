export interface TriggerMatch {
  matches: boolean;
  reason?: string;
}

export function noMatch(reason: string): TriggerMatch {
  return { matches: false, reason };
}

/** The group ids a message carries (`group_id`, `group_chat_id`). */
export function messageGroupIds(data: any): Array<string> {
  return [data.group_id, data.group_chat_id].filter(Boolean) as Array<string>;
}
