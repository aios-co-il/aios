// Who is calling: the user Supabase Auth finds for the Authorization
// header's token, or the 401 that answers a token it refuses.
import type {
  SupabaseClient,
  User,
} from "https://esm.sh/@supabase/supabase-js@2.39.3";

import { json } from "./respond.ts";

export async function resolveCaller(
  authHeader: string,
  admin: SupabaseClient,
): Promise<{ user: User } | { refused: Response }> {
  const token = authHeader.replace("Bearer ", "");
  const {
    data: { user },
    error: authError,
  } = await admin.auth.getUser(token);
  if (authError || !user) {
    return { refused: json({ error: "Unauthorized" }, 401) };
  }
  return { user };
}
