import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";

/** A Supabase client as crm-tables uses it: the user's (RLS) or the service role's. */
export type Db = ReturnType<typeof serviceRoleClient>;

/** The two clients a request may use; tests pass fakes. */
export type Clients = {
  userClient: (req: Request) => Db;
  adminClient: () => Db;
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

/** The service-role client, for writes the caller's scope was checked for. */
export function serviceRoleClient() {
  return createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
}
