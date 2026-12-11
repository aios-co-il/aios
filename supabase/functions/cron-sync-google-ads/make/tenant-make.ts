import {
  type AdsTable,
  type CronContext,
  errorMessage,
  pause,
  type TableResult,
} from "../context.ts";
import type { CronRequest } from "../request.ts";
import type { ScenarioRun } from "./blueprint.ts";
import { type MakeAccount, patchAndRunScenario } from "./run-scenario.ts";

/**
 * The tenant's Make account, or null (each table then skipped, with the
 * reason, in `results`).
 */
export async function tenantMakeAccount(
  ctx: CronContext,
  tenantId: string,
  makeTables: Array<AdsTable>,
  results: Array<TableResult>,
): Promise<MakeAccount | null> {
  const { data: makeInt } = await ctx.supabase
    .from("tenant_integrations")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("integration_type", "make_api")
    .single();
  const settings = makeInt?.settings as
    { api_token?: string; region?: string } | undefined;
  const reason = !makeInt
    ? "No Make integration"
    : !settings?.api_token
      ? "No API token"
      : null;
  if (reason) {
    for (const t of makeTables) {
      results.push({ table: t.name, status: "skipped", reason });
    }
    return null;
  }
  return {
    apiToken: settings?.api_token as string,
    region: settings?.region || "eu2",
  };
}

/**
 * Runs each table's Make scenario for the window: one run a day for a
 * backfill (5 s apart), else one run (2 s between tables).
 */
export async function runMakeTables(
  account: MakeAccount,
  tenantId: string,
  makeTables: Array<AdsTable>,
  request: CronRequest,
  webhookUrl: string,
  results: Array<TableResult>,
): Promise<void> {
  for (const table of makeTables) {
    const s = table.integration_settings || {};
    if (!s.make_scenario_id) {
      results.push({
        table: table.name,
        status: "skipped",
        reason: "No scenario ID",
      });
      continue;
    }
    const sid = String(Math.floor(Number(s.make_scenario_id)));
    const run: ScenarioRun = {
      tableId: table.id,
      tenantId,
      customerId: s.customer_id ? String(s.customer_id) : undefined,
      campaignType: s.campaign_type || "leads",
      connectionId: s.make_connection_id
        ? String(s.make_connection_id)
        : undefined,
      startDate: request.startDate,
      endDate: request.endDate,
      webhookUrl,
    };
    if (request.isBackfill) {
      results.push(await backfillDays(account, sid, table, run));
      continue;
    }
    try {
      await patchAndRunScenario(account, sid, run);
      results.push({
        table: table.name,
        status: "triggered",
        date: request.startDate,
      });
    } catch (err) {
      console.error(`Sync error ${table.name}:`, errorMessage(err));
      results.push({
        table: table.name,
        status: "error",
        reason: errorMessage(err),
      });
    }
    await pause(2000);
  }
}

/**
 * One scenario run per day of the window. One result per table, so the
 * counts are tables, not days; a backfill whose every day failed synced
 * nothing (AIO-342).
 */
async function backfillDays(
  account: MakeAccount,
  sid: string,
  table: AdsTable,
  run: ScenarioRun,
): Promise<TableResult> {
  const current = new Date(run.startDate);
  const end = new Date(run.endDate);
  let dayCount = 0;
  const failedDays: Array<{ date: string; reason: string }> = [];
  while (current <= end) {
    const dayStr = current.toISOString().slice(0, 10);
    try {
      await patchAndRunScenario(account, sid, {
        ...run,
        startDate: dayStr,
        endDate: dayStr,
      });
      dayCount++;
      await pause(5000);
    } catch (err) {
      console.error(
        `Backfill error ${table.name} ${dayStr}:`,
        errorMessage(err),
      );
      failedDays.push({ date: dayStr, reason: errorMessage(err) });
    }
    current.setDate(current.getDate() + 1);
  }
  return {
    table: table.name,
    status: dayCount > 0 ? "backfilled" : "error",
    days: dayCount,
    failed_days: failedDays,
  };
}
