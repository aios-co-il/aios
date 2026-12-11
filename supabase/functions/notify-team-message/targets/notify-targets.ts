// Where each member's notice goes, first match wins:
// 1. the member's group override; 2. the channel's group (sent once);
// 3. the member's phone override; 4. the profile's group;
// 5. the profile's phone, else the campaigner's.
import type { Member, Profile, TeamMembers } from "./team-members.ts";

export type PhoneTarget = { phone: string; name: string };

export type NotifyTargets = {
  groups: Set<string>;
  phones: Array<PhoneTarget>;
};

type Target = { group: string } | { phone: string } | null;

const MEMBER_NAME = "חבר צוות";

/** The groups and phones to notify. */
export function notifyTargets(team: TeamMembers): NotifyTargets {
  const groups = new Set<string>();
  const phones: Array<PhoneTarget> = [];
  for (const member of team.members) {
    const profile = team.profiles.find((p) => p.id === member.user_id);
    if (!profile) {
      continue;
    }
    const target = targetOf(member, profile, team);
    if (target && "group" in target) {
      groups.add(target.group);
    } else if (target) {
      phones.push({
        phone: target.phone,
        name: profile.full_name || MEMBER_NAME,
      });
    }
  }
  return { groups, phones };
}

/** One member's target by the priority above. */
function targetOf(member: Member, profile: Profile, team: TeamMembers): Target {
  if (member.notify_override_group) {
    return { group: member.notify_override_group };
  }
  if (team.channelGroupLink) {
    return { group: team.channelGroupLink };
  }
  if (member.notify_override_phone) {
    return { phone: member.notify_override_phone };
  }
  if (profile.notification_group_link) {
    return { group: profile.notification_group_link };
  }
  const phone =
    profile.phone ||
    (profile.campaigner_id
      ? team.campaignerPhones[profile.campaigner_id]
      : null);
  return phone ? { phone } : null;
}
