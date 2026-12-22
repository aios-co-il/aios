/** The collector's key in carmen_round_state and carmen_findings.collector. */
export const GROUP_UPDATES_COLLECTOR = "group_updates";
/**
 * The version of the rules that pick a draft (the model prompt and the card
 * event types). Raise it when they change: live drafts of an older version
 * are no longer reported, so the next complete run clears them.
 */
export const GROUP_UPDATES_VERSION = "2";
