// notify-team-message: tells a team channel's other members about a new
// message on WhatsApp, through the tenant's Green API line.
import { serviceClient, userClient } from "../../_shared/supabase-clients.ts";
import { corsHeaders, messageOf, reply } from "../respond.ts";
import { mayNotifyChannel } from "./caller-access.ts";
import { notifyAll } from "./notify-all.ts";
import { readNotifyRequest } from "./notify-request.ts";

/** Checks the caller, reads the body and notifies the channel. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return reply({ error: "Missing authorization" }, 401);
    }
    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: userError,
    } = await userClient(authHeader).auth.getUser(token);
    if (userError || !user) {
      return reply({ error: "Unauthorized" }, 401);
    }
    const request = await readNotifyRequest(req);
    if (!request.channelId || !request.tenantId || !request.messageContent) {
      return reply({ error: "Missing required fields" }, 400);
    }
    const db = serviceClient();
    if (
      !(await mayNotifyChannel(
        db,
        request.channelId,
        request.tenantId,
        user.id,
      ))
    ) {
      return reply({ error: "Access denied" }, 403);
    }
    return await notifyAll(db, request, user.id);
  } catch (err) {
    console.error("❌ Unexpected error:", err);
    return reply({ error: messageOf(err) }, 500);
  }
}
