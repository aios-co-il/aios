// Public meeting summary share page: summaries and tasks by share token (aios#1769).
import { serviceClient } from "../_shared/supabase-clients.ts";
import { handleSharedSummary } from "./handler.ts";
import { databaseShareSource } from "./store.ts";

Deno.serve((request) =>
  handleSharedSummary(request, databaseShareSource(serviceClient())),
);
