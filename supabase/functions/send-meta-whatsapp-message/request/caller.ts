// send-meta-whatsapp-message: who is calling. A service-role key acts for
// the senderUserId it names; any other token must be a signed-in user.
import {
  type DbClient,
  serviceClient,
  userClient,
} from "../../_shared/supabase-clients.ts";
import { reply } from "../respond.ts";

export type Caller = {
  /** Service-role client for the line, the guard and the history row. */
  admin: DbClient;
  /** Reads the client or lead: the caller's own view unless service role. */
  entityClient: DbClient;
  isServiceRole: boolean;
  /** The signed-in user; empty for a service call until the body names one. */
  userId: string;
};

/** The caller of `request`, or the 401 that refuses it. */
export async function readCaller(request: Request): Promise<Caller | Response> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authHeader = request.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "");
  if (!supabaseUrl || !serviceKey || !jwt) {
    return reply({ error: "unauthorized" }, 401);
  }
  const admin = serviceClient();
  if (jwt === serviceKey) {
    return { admin, entityClient: admin, isServiceRole: true, userId: "" };
  }
  const authClient = userClient(authHeader);
  const { data, error } = await authClient.auth.getUser(jwt);
  if (error || !data.user) {
    return reply({ error: "unauthorized" }, 401);
  }
  return {
    admin,
    entityClient: authClient,
    isServiceRole: false,
    userId: data.user.id,
  };
}
