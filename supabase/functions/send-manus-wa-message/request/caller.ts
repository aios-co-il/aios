// send-manus-wa-message: who is calling. A service-role key (another edge
// function) acts for the senderUserId its body names; any other token must
// be a signed-in user.
import {
  createClient,
  type SupabaseClient,
} from "https://esm.sh/@supabase/supabase-js@2.39.3";

import { reply } from "../respond.ts";

export type Caller = {
  /** Reads the contact, group and active tenant: the caller's view unless service role. */
  entityClient: SupabaseClient;
  isServiceRole: boolean;
  /** The signed-in user; empty for a service call until the body names one. */
  userId: string;
};

/** The caller of `request`, or the 401 that refuses it. */
export async function readCaller(request: Request): Promise<Caller | Response> {
  const authHeader = request.headers.get("Authorization");
  if (!authHeader) {
    return reply({ error: "Missing authorization header" }, 401);
  }
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
  const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const token = authHeader.replace("Bearer ", "");
  if (token === SERVICE_ROLE_KEY) {
    return {
      entityClient: createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      }),
      isServiceRole: true,
      userId: "",
    };
  }
  const userClient = createClient(
    SUPABASE_URL,
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    },
  );
  const {
    data: { user },
    error,
  } = await userClient.auth.getUser(token);
  if (error || !user) {
    return reply({ error: "Unauthorized" }, 401);
  }
  return { entityClient: userClient, isServiceRole: false, userId: user.id };
}
