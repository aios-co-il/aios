// Carmen Approval Execute — runs a pending row from agent_approval_queue.
// Routes to carmen-fb-tools / carmen-google-tools / carmen-save-media based on tool_name.
// Used by run-ai-agent (when Carmen calls execute_pending_approval) and by the
// approvals UI (ApprovalsTab), which also rejects through { decision: "reject" }.
// AIO-230: approver gate and claim: _shared/carmen/approvals/approver.ts.
// Request flow: request.ts; tools it runs itself: tools/handlers.ts; routed tools: tools/routes.ts.
import { handleRequest } from "./request.ts";

Deno.serve(handleRequest);
