import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** A Supabase client as crm-records uses it: the user's (RLS) or the service role's. */
export type Db = ReturnType<typeof serviceRoleClient>;

/** The two clients a request may use; tests pass fakes. */
export type Clients = {
  userClient: (req: Request) => Db;
  /** Null when the service role key is not configured. */
  adminClient: () => Db | null;
};

/** A client that acts as the caller, so RLS applies. */
export function userClient(req: Request): Db {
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

/** The service-role client, which reads past RLS row limits; null without a key. */
export function adminClient(): Db | null {
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  return serviceRoleKey ? serviceRoleClient(serviceRoleKey) : null;
}

/** A service-role client for the given key. */
function serviceRoleClient(serviceRoleKey = "") {
  return createClient(Deno.env.get("SUPABASE_URL") ?? "", serviceRoleKey);
}
