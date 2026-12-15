import { createClient } from "https://esm.sh/@supabase/supabase-js@2.75.0";
import { asUuidOrNull } from "../_shared/uuid.ts";
import { requireAuth } from "../_shared/security.ts";
import { authorizeApprovalActor } from "../_shared/carmen/approvals/approver.ts";
import { SB_SERVICE, SB_URL } from "./config.ts";
import { claimForRun, markApprovalFailed, rejectApproval } from "./decision.ts";
import { executeApproval } from "./execute.ts";
import { corsHeaders, reply, respond } from "./http.ts";
import { errorText, type ApprovalRun } from "./run.ts";

/** Rejects or runs one agent_approval_queue row for an authorised caller. */
export async function handleRequest(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  const supabase = createClient(SB_URL, SB_SERVICE);
  // Set once this call has claimed a row ('executing'); the catch below closes it.
  let claimed: { id: string; tenant_id: string } | null = null;
  try {
    const decided = await decide(req, supabase);
    if (decided instanceof Response) {
      return decided;
    }
    claimed = decided.row;
    return await executeApproval(decided);
  } catch (e) {
    console.error("[carmen-approval-execute]", e);
    // A row this call claimed must not stay 'executing' forever. The action may or
    // may not have run, so it is closed as failed and never retried automatically.
    if (claimed) {
      try {
        await markApprovalFailed(supabase, claimed, {
          error: errorText(e),
          outcome_unknown: true,
        });
      } catch (markErr) {
        console.error("[carmen-approval-execute] mark failed", markErr);
      }
    }

    return reply({
      status: 500,
      body: {
        error: errorText(e),
        // The row was claimed, so the action may have run.
        outcome_unknown: Boolean(claimed),
      },
    });
  }
}

/**
 * Authorises the caller and settles the row: a rejection or a row that cannot run
 * gets its reply; otherwise the row is claimed for this call to run.
 */
async function decide(
  req: Request,
  supabase: ApprovalRun["supabase"],
): Promise<Response | ApprovalRun> {
  const auth = await requireAuth(req);
  if (!auth) {
    return reply({ status: 401, body: { error: "unauthorized" } });
  }

  const body = await req.json().catch(() => ({}));
  // Accept `_approval_id` too: resume-agent-run invokes agent_tools handlers
  // with {...tool_input, _approval_id, _approved_by}.
  const approval_id = asUuidOrNull(body.approval_id || body._approval_id);
  // A signed-in caller approves as themselves; only service callers name the approver.
  // Never write literal "system" into uuid columns (WhatsApp / automation callers).
  const approved_by =
    auth.kind === "user"
      ? auth.userId
      : asUuidOrNull(body.approved_by ?? body._approved_by);
  if (!approval_id) {
    return respond({ error: "approval_id required" }, 400);
  }

  const { data: row, error } = await supabase
    .from("agent_approval_queue")
    .select("*")
    .eq("id", approval_id)
    .maybeSingle();
  if (error || !row) {
    return respond({ error: "approval_not_found" }, 404);
  }

  const mode = body.decision === "reject" ? "reject" : "execute";
  const authz = await authorizeApprovalActor(supabase, row, approved_by, mode);
  if (!authz.ok) {
    return reply({
      status: authz.status,
      body: { error: authz.error, approval_id },
    });
  }

  if (mode === "reject") {
    return reply(await rejectApproval(supabase, row, approved_by, body.reason));
  }

  if (row.status === "executed") {
    return respond({
      success: true,
      already_executed: true,
      result: row.execution_result,
    });
  }
  if (row.status === "rejected") {
    return respond({ error: "rejected" }, 400);
  }
  const run = await claimForRun(supabase, row, approved_by);
  if ("reply" in run) {
    return reply(run.reply);
  }

  return {
    supabase,
    row: run.claimed,
    approvalId: approval_id,
    approvedBy: approved_by,
  };
}
