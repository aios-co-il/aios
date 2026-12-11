// redeploy trigger: WhatsApp subagent/reminder delivery stays on originating chat_id (2026-08-27b)
// Request flow: handler.ts; each kind of run in steps/; WhatsApp delivery in notify/ and batch/.
import { handleTask } from "./handler.ts";

Deno.serve(handleTask);
