// The channel's other members who want notices, with their profiles, the
// campaigner phones that stand in for a missing profile phone, and the
// channel's own notification group.
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { Tables } from "../../_shared/database.types.ts";

export type Member = Pick<
  Tables<"team_channel_members">,
  | "user_id"
  | "notify_enabled"
  | "notify_override_phone"
  | "notify_override_group"
>;

export type Profile = Pick<
  Tables<"profiles">,
  "id" | "full_name" | "phone" | "notification_group_link" | "campaigner_id"
>;

export type TeamMembers = {
  channelGroupLink: string | null;
  members: Array<Member>;
  profiles: Array<Profile>;
  campaignerPhones: Record<string, string>;
};

/** The members to notify, or the reason nobody is (null reason = silent). */
export async function loadTeamMembers(
  db: DbClient,
  channelId: unknown,
  senderId: string,
): Promise<TeamMembers | { reason: string | null }> {
  // tenant-scope: the channel the caller posted in, read by its id.
  const { data: channelData } = await db
    .from("team_channels")
    .select("notification_group_link")
    .eq("id", String(channelId))
    .single();
  const channelGroupLink = channelData?.notification_group_link || null;

  // tenant-scope: that channel's members, read by its id.
  const { data: rows, error } = await db
    .from("team_channel_members")
    .select(
      "user_id, notify_enabled, notify_override_phone, notify_override_group",
    )
    .eq("channel_id", String(channelId))
    .neq("user_id", senderId);
  if (error || !rows?.length) {
    return { reason: null };
  }
  const members = rows.filter((m) => m.notify_enabled !== false);
  if (members.length === 0) {
    return { reason: "All members have notifications disabled" };
  }

  // tenant-scope: the profiles of those members, read by user id.
  const { data: profiles } = await db
    .from("profiles")
    .select("id, full_name, phone, notification_group_link, campaigner_id")
    .in(
      "id",
      members.map((m) => m.user_id),
    );
  if (!profiles?.length) {
    return { reason: "No profiles found" };
  }
  const campaignerPhones = await phonesOfCampaigners(db, profiles);
  return { channelGroupLink, members, profiles, campaignerPhones };
}

/** Campaigner phones of profiles that have a campaigner but no phone. */
async function phonesOfCampaigners(
  db: DbClient,
  profiles: Array<Profile>,
): Promise<Record<string, string>> {
  const ids = profiles.flatMap((p) =>
    p.campaigner_id && !p.phone ? [p.campaigner_id] : [],
  );
  const phones: Record<string, string> = {};
  if (ids.length === 0) {
    return phones;
  }
  // tenant-scope: the campaigners those profiles link to, read by id.
  const { data: campaigners } = await db
    .from("campaigners")
    .select("id, phone")
    .in("id", ids);
  for (const c of campaigners ?? []) {
    if (c.phone) {
      phones[c.id] = c.phone;
    }
  }
  return phones;
}
