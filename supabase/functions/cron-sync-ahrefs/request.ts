/** How this call should run: which batch, a dry run, or every table. */
export type CronRequest = {
  batchOffset: number;
  dryRun: boolean;
  forceAll: boolean;
};

/** The call's options; the cron's empty body means the first real batch. */
export async function readCronRequest(req: Request): Promise<CronRequest> {
  let batchOffset = 0;
  let dryRun = false;
  let forceAll = false;
  try {
    const body = await req.json();
    batchOffset = Number(body?.batch_offset) || 0;
    dryRun = body?.dry_run === true;
    forceAll = body?.force === true;
  } catch {
    /* empty cron body */
  }
  return { batchOffset, dryRun, forceAll };
}
