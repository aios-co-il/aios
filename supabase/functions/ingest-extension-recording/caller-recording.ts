import type { DbClient } from "../_shared/supabase-clients.ts";

const COLUMNS =
  "id, tenant_id, meeting_id, source, client_id, lead_id, agency_id, campaigner_ids, summary_scope, meeting_topic, topic_set_manually, start_time, duration, host_email, file_path, audio_file_path, audio_file_paths, transcription, calendar_event_id";

/**
 * The recording the signed-in caller asked to process, or null when they may not use it.
 * RLS on zoom_recordings shows only the organization the website has open, while the
 * Android app works in its own. So a recording RLS hides is still found when the caller
 * uploaded it from the app (`carmen_app_create_recording` keeps those in
 * `<tenant>/app/<user>/`) and is still a member of its organization.
 */
export async function recordingForCaller(
  caller: DbClient,
  admin: DbClient,
  userId: string,
  recordingId: string,
) {
  // tenant-scope: the caller's own client, so RLS limits the read to their organization.
  const visible = await caller
    .from("zoom_recordings")
    .select(COLUMNS)
    .eq("id", recordingId)
    .maybeSingle();
  if (visible.error) {
    throw new Error(`Recording read failed: ${visible.error.message}`);
  }
  if (visible.data) {
    return visible.data;
  }

  const memberships = await caller
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId);
  if (memberships.error) {
    throw new Error(`Membership read failed: ${memberships.error.message}`);
  }
  const tenantIds = memberships.data.map((row) => row.tenant_id);
  if (tenantIds.length === 0) {
    return null;
  }

  // tenant-scope: only organizations the caller is a member of, read above as the caller.
  const uploaded = await admin
    .from("zoom_recordings")
    .select(COLUMNS)
    .in("tenant_id", tenantIds)
    .eq("id", recordingId)
    .maybeSingle();
  if (uploaded.error) {
    throw new Error(`Recording read failed: ${uploaded.error.message}`);
  }
  const recording = uploaded.data;
  const ownFolder = `${recording?.tenant_id}/app/${userId}/`;
  return recording?.file_path?.startsWith(ownFolder) ? recording : null;
}
