// Carmen FB Tools — single dispatcher for create/update/pause/resume/replace_lead_form on Meta.
// All write actions require confirmed=true. Approval gating is handled upstream by run-ai-agent
// via agent_approval_queue; this function performs the actual API call once approved.
// Callers (AIO-239, ./gate.ts): the service role (approval execute, scheduler,
// shutdown runner) with the tenant in the body, or a user JWT scoped to the user's own tenant.
import { handleFbRequest } from "./handler.ts";

Deno.serve(handleFbRequest);
