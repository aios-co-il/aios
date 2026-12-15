import {
  leadSourceMatches,
  leadSourceTagName,
} from "../../../supabase/functions/_shared/lead-source/source-key.ts";
import { leadSourceDisplay, type LeadSourceLike } from "./leadSource";

const GENERIC_ORIGIN_TAG_NAMES = new Set(["אחר", "other"]);

/**
 * Tag names derived from campaign + arrival source so leads can be filtered
 * by origin. Campaign name is kept as-is; source uses its origin-tag name
 * (leadSourceTagName: "Facebook Ads" and "FB" both tag FB, the same tag the
 * database trigger adds). Empty / "אחר" sources are skipped, and a source that
 * duplicates the campaign name is not added twice.
 */
export function leadOriginTagNames(
  lead: LeadSourceLike | null | undefined,
): Array<string> {
  const names: Array<string> = [];
  const seen = new Set<string>();

  /** Add a tag name once, skipping empty and generic names. */
  function push(value: string | null | undefined) {
    const name = value?.trim();
    if (!name) {
      return;
    }
    const key = name.toLowerCase();
    if (
      GENERIC_ORIGIN_TAG_NAMES.has(key) ||
      GENERIC_ORIGIN_TAG_NAMES.has(name)
    ) {
      return;
    }
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    names.push(name);
  }

  push(lead?.campaign_name);
  push(leadSourceTagName(lead?.source));
  return names;
}

/** Whether the lead re-arrived, so created_at moved past its first arrival. */
export function leadCreatedAtWasBumped(
  lead: LeadSourceLike | null | undefined,
): boolean {
  if (!lead?.first_created_at || !lead.created_at) {
    return false;
  }
  return (
    new Date(lead.first_created_at).getTime() + 1000 <
    new Date(lead.created_at).getTime()
  );
}

/**
 * Whether the lead now arrives through another channel than it first did.
 * Sources compare by key, so "paid_ads" then "FB" is the same channel (both
 * show as FB); unknown texts compare as written, and match in both directions
 * because a configured "other" alone would take any unknown text.
 */
export function leadArrivalSourceChanged(
  lead: LeadSourceLike | null | undefined,
): boolean {
  const first = lead?.first_source;
  const current = lead?.source;
  if (!first || !current) {
    return false;
  }
  return !(
    leadSourceMatches(first, current) && leadSourceMatches(current, first)
  );
}

/** The source field's label: "updated arrival source" once the channel changed. */
export function leadSourceFieldLabel(
  lead: LeadSourceLike | null | undefined,
): string {
  return leadArrivalSourceChanged(lead) ? "מקור הגעה מעודכן" : "מקור הליד";
}

/** The lead's first arrival source as shown on a lead. */
export function leadFirstSourceDisplay(
  lead: LeadSourceLike | null | undefined,
): string {
  if (!lead?.first_source) {
    return "";
  }
  return leadSourceDisplay({ source: lead.first_source });
}
