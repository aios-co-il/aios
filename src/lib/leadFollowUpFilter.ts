import { jerusalemYmd } from "./calendarTimeZone.ts";

/** Which follow-up dates the leads screen shows; both off means no filter. */
export interface LeadFollowUpFilter {
  /** Follow-up date is today. */
  today: boolean;
  /** Follow-up date is before today. */
  overdue: boolean;
}

/** The query methods the filter needs, as on a PostgREST filter builder. */
interface FollowUpQuery<Q> {
  eq: (column: string, value: string) => Q;
  lt: (column: string, value: string) => Q;
  lte: (column: string, value: string) => Q;
  order: (column: string, options: { ascending: boolean }) => Q;
}

export const NO_FOLLOW_UP_FILTER: LeadFollowUpFilter = {
  today: false,
  overdue: false,
};

/** True when the filter limits leads by follow-up date. */
export function hasFollowUpFilter(filter: LeadFollowUpFilter): boolean {
  return filter.today || filter.overdue;
}

/**
 * Limits a leads query by follow-up date, oldest due first. "Today" is the
 * Israeli calendar day, not the UTC one, so the filter holds after midnight.
 */
export function applyFollowUpFilter<Q extends FollowUpQuery<Q>>(
  query: Q,
  filter: LeadFollowUpFilter = NO_FOLLOW_UP_FILTER,
  now: Date = new Date(),
): Q {
  if (!hasFollowUpFilter(filter)) {
    return query;
  }
  const today = jerusalemYmd(now);
  const filtered =
    filter.today && filter.overdue
      ? query.lte("follow_up_date", today)
      : filter.today
        ? query.eq("follow_up_date", today)
        : query.lt("follow_up_date", today);
  return filtered.order("follow_up_date", { ascending: true });
}

/** The same filter as get_leads_by_stages arguments (Kanban view). */
export function followUpRpcParams(filter: LeadFollowUpFilter): {
  p_follow_up_today: boolean;
  p_follow_up_overdue: boolean;
} {
  return {
    p_follow_up_today: filter.today,
    p_follow_up_overdue: filter.overdue,
  };
}

/** Reads a saved preset; presets saved before the split hold only followUpToday. */
export function followUpFilterFromPreset(preset: {
  followUpToday?: unknown;
  followUpOverdue?: unknown;
}): LeadFollowUpFilter {
  return {
    today: preset.followUpToday === true,
    overdue: preset.followUpOverdue === true,
  };
}
