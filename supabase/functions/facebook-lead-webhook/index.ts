// redeploy trigger: rebundle _shared/lead-pipeline-stage.ts and unarchive-lead.ts (PR #2397)
import { handleRequest } from "./handler.ts";

Deno.serve(handleRequest);
