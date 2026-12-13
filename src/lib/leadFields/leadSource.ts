import { LEAD_SOURCE_KEY_LABELS } from "../../../supabase/functions/_shared/lead-source/source-key.ts";
import { compactText } from "./compactText";

export const LEAD_SOURCE_LABELS: Record<string, string> = {
  ...LEAD_SOURCE_KEY_LABELS,
  // Legacy UI values that are not on the current lead_source enum
  phone: "טלפון",
  facebook: "FB",
  google: "גוגל",
};

export const LEAD_SOURCE_SELECT_OPTIONS = (
  [
    "paid_ads",
    "website",
    "referral",
    "social_media",
    "cold_call",
    "email_campaign",
    "event",
    "whatsapp",
    "other",
  ] as const
).map((value) => ({ value, label: LEAD_SOURCE_KEY_LABELS[value] }));

export type LeadSourceLike = {
  campaign_name?: string | null;
  source?: string | null;
  first_source?: string | null;
  created_at?: string | null;
  first_created_at?: string | null;
};

/** The source as shown on a lead: paid ads and FB variants all read "FB". */
export function leadSourceDisplay(
  lead: LeadSourceLike | null | undefined,
): string {
  const source = lead?.source?.trim();
  if (!source) {
    return "";
  }
  if (
    source === "paid_ads" ||
    source === "facebook" ||
    compactText(source) === "fb"
  ) {
    return "FB";
  }
  return LEAD_SOURCE_LABELS[source] || source;
}

/**
 * The fixed source options, plus the lead's own source when a webhook sent
 * free text (e.g. "FB"), so the select shows it and saving keeps it.
 */
export function leadSourceSelectOptions(
  current: string | null | undefined,
): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [
    ...LEAD_SOURCE_SELECT_OPTIONS,
  ];
  if (current && !options.some((opt) => opt.value === current)) {
    options.unshift({
      value: current,
      label: leadSourceDisplay({ source: current }),
    });
  }

  return options;
}
