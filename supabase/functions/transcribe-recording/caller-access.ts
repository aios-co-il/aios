import {
  isGatewayServiceRoleRequest,
  projectServiceRoleKeys,
} from "../_shared/auth/edge-caller-auth.ts";
import { userClient } from "../_shared/supabase-clients.ts";

/**
 * Whether the caller may transcribe this recording: the service role (the
 * recording pipeline), or a signed-in user whose own access (RLS on
 * zoom_recordings) shows the row. The public anon key and users of other
 * tenants see nothing, so they get the same answer as for a missing recording.
 */
export async function callerMayUseRecording(
  req: Request,
  recordingId: string,
): Promise<boolean> {
  const authorization = req.headers.get("Authorization");
  if (
    isGatewayServiceRoleRequest(
      authorization,
      projectServiceRoleKeys((name) => Deno.env.get(name)),
    )
  ) {
    return true;
  }
  if (!authorization) {
    return false;
  }
  // tenant-scope: the caller's own client, so RLS limits the read to their tenants.
  const { data, error } = await userClient(authorization)
    .from("zoom_recordings")
    .select("id")
    .eq("id", recordingId)
    .maybeSingle();
  if (error) {
    console.error("⚠️ Recording access check failed:", error.message);
    return false;
  }
  return !!data;
}
