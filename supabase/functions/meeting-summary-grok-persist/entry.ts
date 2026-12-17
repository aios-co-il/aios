import { createGrokPersistHandler } from "./handler.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";

const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

Deno.serve(
  createGrokPersistHandler({
    isServiceCaller: (req) =>
      req.headers.get("Authorization") === `Bearer ${serviceKey}`,
    admin: serviceClient,
  }),
);
