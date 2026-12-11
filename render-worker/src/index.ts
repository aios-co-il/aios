// Video Studio worker. Claims queued marketing_runs by kind and runs up to CONCURRENCY of
// them at once, so one slow or failed clip never holds up the others.
import { flagged } from "./guard.ts";
import { HANDLERS } from "./handlers.ts";
import { createInFlight } from "./inflight.ts";
import { rowsOf } from "./jobs/rows.ts";
import type { VideoRun } from "./jobs/types.ts";
import { claimableKinds, runSlots } from "./loop.ts";
import { advanceProduction, finish } from "./run-outcome.ts";
import { createSupabaseRest } from "./supabaseRest.ts";
import type { SupabaseRest } from "./supabaseRest.ts";
import { loadTargets } from "./targets.ts";

const POLL_MS = Number(process.env.POLL_MS) || 5000;
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY) || 8);
const DRAIN = process.env.DRAIN === "1";
/** With DRAIN, keep polling this long after the queue empties (preview runners). */
const DRAIN_IDLE_MS = Number(process.env.DRAIN_IDLE_MS) || 0;
const MAX_ATTEMPTS = Number(process.env.MAX_ATTEMPTS) || 3;
const WORKER_ID = process.env.WORKER_ID || `render-worker-${process.pid}`;
/** A runner with a time limit stops claiming clips and lip syncs this long after start (unset: never). */
const STOP_CLAIMING_AT = Number(process.env.STOP_CLAIMING_AFTER_MS)
  ? Date.now() + Number(process.env.STOP_CLAIMING_AFTER_MS)
  : Infinity;
const inFlight = createInFlight({ maxAttempts: MAX_ATTEMPTS });

const targets = loadTargets().map((target) => ({
  ...target,
  workerId: `${WORKER_ID}-${target.name}`,
  db: createSupabaseRest({
    url: target.url,
    serviceRoleKey: target.serviceRoleKey,
  }),
}));

/** Claims one run and runs it; false when the queue had nothing to claim. */
async function processOne(db: SupabaseRest, workerId: string) {
  const claimed = await inFlight.claim(
    db.rpc("claim_video_run", {
      p_kinds: claimableKinds(
        Object.keys(HANDLERS),
        Date.now(),
        STOP_CLAIMING_AT,
      ),
      p_worker: workerId,
    }),
  );
  const run = rowsOf<VideoRun>(claimed)[0] ?? null;
  if (!run) {
    return false;
  }
  inFlight.hold(db, run);
  console.log(
    `[worker] ${workerId} claimed ${run.kind} ${run.id} (attempt ${run.attempts})`,
  );
  try {
    const result = await HANDLERS[run.kind].run({
      db,
      run,
      submitting: (submit) => inFlight.submitting(run, submit),
    });
    await finish(db, run, {
      status: "completed",
      error: null,
      output: { ...(run.output ?? {}), ...result.output },
      cost_usd: result.costUsd ?? 0,
      tokens_in: result.tokensIn ?? 0,
      tokens_out: result.tokensOut ?? 0,
      credits: result.credits ?? null,
      provider: result.provider ?? "render-worker",
    });
    console.log(`[worker] ${workerId} completed ${run.id}`);
    await advanceProduction(db, run);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const retry =
      run.attempts < MAX_ATTEMPTS &&
      !flagged(error, "final") &&
      !/limit is|is required|No OpenAI key|no approved clips/.test(message);
    console.error(
      `[worker] ${run.id} failed (${retry ? "will retry" : "final"}): ${message}`,
    );
    await finish(db, run, {
      status: retry ? "queued" : "failed",
      error: message.slice(0, 2000),
    });
    if (!retry) {
      await HANDLERS[run.kind]
        .onFailed?.({ db, run })
        .catch((hookError) =>
          console.error(`[worker] ${run.id} failure hook`, hookError),
        );
    }
    // After the scene is marked failed, so the film is assembled without it.
    if (!retry) {
      await advanceProduction(db, run);
    }
  } finally {
    inFlight.release(run);
  }
  return true;
}

// A stop (GitHub cancels a job with SIGINT, then SIGTERM, then kills it ~10 s later) puts this
// worker's runs back to queued and exits, so the next worker resumes them at once.
let stopping = false;
let exiting: Promise<void> | null = null;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
    exiting ??= inFlight
      .requeue()
      .then(
        (ids) => {
          if (ids.length) {
            console.log(`[worker] ${signal}: queued again ${ids.join(", ")}`);
          }
        },
        (error) => console.error(`[worker] ${signal}: requeue failed`, error),
      )
      .finally(() => process.exit(0));
  });
}

console.log(
  `[worker] ${WORKER_ID} ${DRAIN ? "draining" : "polling"} ${targets.map((target) => target.name).join(", ")} every ${POLL_MS}ms with ${CONCURRENCY} slots each`,
);
await Promise.all(
  targets.map((target) =>
    runSlots({
      processOne: () => processOne(target.db, target.workerId),
      concurrency: CONCURRENCY,
      drain: DRAIN,
      idleMs: DRAIN_IDLE_MS,
      shouldStop: () => stopping,
      sleep: () => new Promise((resolve) => setTimeout(resolve, POLL_MS)),
      onError: (error) =>
        console.error(
          `[worker] ${target.workerId} poll error`,
          error instanceof Error ? error.message : error,
        ),
    }),
  ),
);
