// send-green-api-message: who is calling. A service-role key (another edge
// function, e.g. run-ai-agent) acts for the senderUserId its body names; any
// other token must be a signed-in user.
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";

export type Caller = {
  /** Reads the contact and active tenant: the caller's view unless service role. */
  entityClient: DbClient;
  isServiceRole: boolean;
  /** The signed-in user; empty for a service call until the body names one. */
  userId: string;
};

/** The caller of `request`, or the 401 that refuses it. */
export async function readCaller(request: Request): Promise<Caller | Response> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) {
    console.error("❌ Missing Authorization header");
    return reply({ error: "Missing authorization header" }, 401);
  }
  const token = authHeader.replace("Bearer ", "");
  if (token === (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")) {
    return { entityClient: serviceClient(), isServiceRole: true, userId: "" };
  }
  const db = userClient(authHeader);
  const {
    data: { user },
    error,
  } = await db.auth.getUser(token);
  if (error || !user) {
    console.error("❌ Authentication failed:", error);
    return reply({ error: "Unauthorized", details: error?.message }, 401);
  }
  return { entityClient: db, isServiceRole: false, userId: user.id };
}
