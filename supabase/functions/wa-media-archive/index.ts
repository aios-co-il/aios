// Keeps a WhatsApp message's file as it arrives; see handler.ts.
import { projectServiceRoleKeys } from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleWaMediaArchive } from "./handler.ts";

Deno.serve((req) =>
  handleWaMediaArchive(
    req,
    serviceClient(),
    projectServiceRoleKeys((name) => Deno.env.get(name)),
  ),
);
