// The editing screen's API for site content (docs/site-cms-plan.md §3.4).
import { serviceClient, userClient } from "../_shared/supabase-clients.ts";
import { handleSiteEditor } from "./handler.ts";

Deno.serve((request) =>
  handleSiteEditor(request, {
    db: serviceClient(),
    userIdOf: async (authorization) => {
      const { data, error } = await userClient(authorization).auth.getUser();
      return error ? null : (data.user?.id ?? null);
    },
  }),
);
