// process-job-queue: claims jobs from the shared queue one at a time
// (claim_next_job) and processes each, up to max_jobs (10 by default, 50 at
// most) or until the queue is empty or a claim fails. Service role only.
import { queueCallerAllowed } from "./caller.ts";
import { processJob } from "./process-job.ts";
import { corsHeaders, respond } from "./respond.ts";
import { queueClient, type QueueContext, type QueueJob } from "./types.ts";

/** Answers one process-job-queue request. */
export async function handleProcessJobQueue(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (!queueCallerAllowed(req)) {
    console.warn("[process-job-queue] refused: caller is not the service role");
    return respond({ error: "Unauthorized" }, 401);
  }
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const ctx: QueueContext = {
      supabase: queueClient(supabaseUrl, supabaseKey),
      supabaseUrl,
      supabaseKey,
    };
    const body = await req.json().catch(() => ({}));
    const jobTypes = body.job_types || null;
    const maxJobs = Math.min(body.max_jobs || 10, 50);

    const results: Array<Record<string, unknown>> = [];
    for (let i = 0; i < maxJobs; i++) {
      const { data: jobs, error: claimError } = await ctx.supabase.rpc(
        "claim_next_job",
        { p_job_types: jobTypes },
      );
      if (claimError) {
        console.error("Error claiming job:", claimError);
        break;
      }
      if (!jobs || jobs.length === 0) {
        break;
      }
      results.push(await processJob(ctx, jobs[0] as QueueJob));
    }
    return respond({ success: true, processed: results.length, results });
  } catch (error) {
    console.error("Error in process-job-queue:", error);
    return respond({ error: (error as Error).message }, 500);
  }
}
