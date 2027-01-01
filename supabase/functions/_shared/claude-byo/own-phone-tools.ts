/**
 * Carmen's tools that touch only the caller's own phone: their rings and meeting rules, actions
 * that wait there for their tap, and links that start a drive. A member who is not a manager has
 * them from their own Claude too, beside BYO_READ_TOOLS. A new one must read and write only rows
 * of the user who asks.
 */
export const BYO_OWN_PHONE_TOOLS: ReadonlySet<string> = new Set([
  "ring_phone_reminder",
  "ring_before_meetings",
  "list_phone_rings",
  "cancel_phone_ring",
  "run_on_phone",
  "get_navigation_link",
]);
