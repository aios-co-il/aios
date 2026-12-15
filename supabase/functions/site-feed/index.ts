// Public feed of a site's published content (docs/site-cms-plan.md §3.5).
import { serviceClient } from "../_shared/supabase-clients.ts";
import { databaseFeedSource, handleSiteFeed } from "./feed.ts";

Deno.serve((request) =>
  handleSiteFeed(request, databaseFeedSource(serviceClient())),
);
