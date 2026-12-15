import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** The caller's Supabase client; RLS decides which tables and fields it reaches. */
export type Db = ReturnType<typeof userClient>;

/** A client that acts as the caller, so RLS applies. */
export function userClient(req: Request) {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? "",
    {
      global: {
        // A missing header is sent as before; getUser then refuses it.
        headers: { Authorization: req.headers.get("Authorization") as string },
      },
    },
  );
}
