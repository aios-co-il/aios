/**
 * Standard pixel "intent" events landing pages often fire instead of `Lead`:
 * each means a visitor left details, asked for contact, scheduled or
 * subscribed, so it counts as a lead. Each inner list names one event; Meta
 * reports it under every name there (Complete Registration three times).
 */
const STANDARD_INTENT_EVENTS: ReadonlyArray<ReadonlyArray<string>> = [
  [
    "complete_registration",
    "offsite_conversion.fb_pixel_complete_registration",
    "omni_complete_registration",
  ],
  ["contact", "offsite_conversion.fb_pixel_contact"],
  ["submit_application", "offsite_conversion.fb_pixel_submit_application"],
  ["schedule", "offsite_conversion.fb_pixel_schedule"],
  ["subscribe", "offsite_conversion.fb_pixel_subscribe"],
];

/** Every insights action type of a standard intent event. */
export const STANDARD_INTENT_LEAD_TYPES = STANDARD_INTENT_EVENTS.flat();

/**
 * Leads the intent events add: each event counts as its largest name, never
 * the sum of its names (בינת הופמן's 15 registrations a day were stored as 45).
 */
export function standardIntentLeads(
  countOf: (actionType: string) => number,
): number {
  return STANDARD_INTENT_EVENTS.reduce(
    (sum, names) => sum + Math.max(...names.map(countOf)),
    0,
  );
}
