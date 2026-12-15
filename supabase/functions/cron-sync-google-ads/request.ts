/** The cron call's parameters and the date window they give. */
export type CronRequest = {
  backfill_from?: string;
  backfill_to?: string;
  table_ids?: Array<string>;
  operational_only?: boolean;
  offset: number;
  startDate: string;
  endDate: string;
  isBackfill: boolean;
};

/**
 * The JSON body ({} when missing or invalid): a backfill window when both
 * ends are given, else yesterday (UTC).
 */
export async function readCronRequest(req: Request): Promise<CronRequest> {
  const body = (await req.json().catch(() => ({}))) as {
    backfill_from?: string;
    backfill_to?: string;
    table_ids?: Array<string>;
    batch_offset?: number;
    operational_only?: boolean;
  };
  const { backfill_from, backfill_to, table_ids, operational_only } = body;
  const window = { offset: Number(body.batch_offset) || 0 };
  if (backfill_from && backfill_to) {
    return {
      backfill_from,
      backfill_to,
      table_ids,
      operational_only,
      ...window,
      startDate: backfill_from,
      endDate: backfill_to,
      isBackfill: true,
    };
  }
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const day = yesterday.toISOString().slice(0, 10);
  return {
    backfill_from,
    backfill_to,
    table_ids,
    operational_only,
    ...window,
    startDate: day,
    endDate: day,
    isBackfill: false,
  };
}
