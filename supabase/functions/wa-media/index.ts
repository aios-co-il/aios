// The link wa_media_link hands out: `GET /wa-media?tenant=<id>&t=<token>`. verify_jwt is off
// because the link is the credential: a valid, unexpired token of that tenant gets a redirect to
// a short signed URL of the message's file on the public API domain; the file is downloaded from
// the line's provider and kept the first time.
// `POST` with the service role keeps a message's file as it arrives (archive-request.ts).
import { projectServiceRoleKeys } from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleWaMedia } from "./handler.ts";

Deno.serve((req) =>
  handleWaMedia(
    req,
    serviceClient(),
    projectServiceRoleKeys((name) => Deno.env.get(name)),
  ),
);
