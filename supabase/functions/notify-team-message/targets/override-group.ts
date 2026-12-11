// The one group a "group" targetOverride sends to: the channel's group, else
// the first member's group override, else the first profile's group.
import type { TeamMembers } from "./team-members.ts";

/** The group link, or null when no source has one. */
export function overrideGroup(team: TeamMembers): string | null {
  return (
    team.channelGroupLink ||
    team.members.find((m) => m.notify_override_group)?.notify_override_group ||
    team.profiles.find((p) => p.notification_group_link)
      ?.notification_group_link ||
    null
  );
}
