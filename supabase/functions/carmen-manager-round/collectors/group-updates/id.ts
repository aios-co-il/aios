/** The collector's key in carmen_round_state and carmen_findings.collector. */
export const GROUP_UPDATES_COLLECTOR = "group_updates";
/**
 * The version of the rules that pick a draft (the model prompt and the card
 * event types), kept on each draft (evidence.rules_version). Raise it when
 * they change: the groups of live drafts picked by older rules are read again
 * under the new ones (live-drafts.ts).
 */
export const GROUP_UPDATES_VERSION = "2";
