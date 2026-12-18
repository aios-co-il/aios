/** Picks the lead of a duplicate group that stays. */
import type { LeadInfo } from "./duplicate-groups.ts";

/** A response status set by hand, not a custom_ default. */
export function hasRealStatus(status: string | null): boolean {
  return !!status && !status.startsWith("custom_");
}

/**
 * The group's leads, the one that stays first: most activity (updates, tasks,
 * messages), then a real response status, then most tags, then the oldest.
 */
export function masterFirst(leads: Array<LeadInfo>): Array<LeadInfo> {
  return [...leads].sort((a, b) => {
    const aActivity = a.updates_count + a.tasks_count + a.messages_count;
    const bActivity = b.updates_count + b.tasks_count + b.messages_count;
    if (aActivity !== bActivity) {
      return bActivity - aActivity;
    }
    const aHasStatus = hasRealStatus(a.response_status) ? 1 : 0;
    const bHasStatus = hasRealStatus(b.response_status) ? 1 : 0;
    if (aHasStatus !== bHasStatus) {
      return bHasStatus - aHasStatus;
    }
    if (a.tags_count !== b.tags_count) {
      return b.tags_count - a.tags_count;
    }
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}
