// redeploy trigger: rebundle _shared/lead-pipeline-stage.ts (PR #2397)
import { handleMaskyooCall } from "./handler.ts";

Deno.serve(handleMaskyooCall);
