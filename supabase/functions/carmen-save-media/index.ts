// Carmen: save media from a chat message into the marketing media library. Only the service
// role calls it (Carmen's save_media_from_chat tool and carmen-approval-execute), and they name
// the tenant Carmen acts for.
import { projectServiceRoleKeys } from "../_shared/auth/edge-caller-auth.ts";
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleSaveMedia } from "./handler.ts";

Deno.serve((req) =>
  handleSaveMedia(req, {
    sb: serviceClient(),
    serviceRoleKeys: projectServiceRoleKeys((name) => Deno.env.get(name)),
  }),
);
