/** The ad accounts behind the tenant's active reports of clients in service. */
import type { DbClient } from "../../../_shared/supabase-clients.ts";
import { googleCustomerId } from "../../../_shared/reconcile/google-api.ts";
import { metaAccountPath } from "../../../_shared/reconcile/meta-api.ts";
import { platformFor } from "../../../_shared/reconcile/run-status.ts";
import { listReconcileTables } from "../../../_shared/reconcile/tables.ts";
import type { ListedTable } from "../../../_shared/reconcile/types.ts";
import type { BudgetAccount } from "./types.ts";

/** The statuses of a client the round covers. */
const CLIENT_STATUSES = ["active", "onboarding"];

/** More reports than one tenant has; reaching it fails the run instead of skipping accounts. */
const MAX_TABLES = 1000;

/** Each ad account once, under the first client whose report shows it. */
export async function listBudgetAccounts(
  db: Pick<DbClient, "from">,
  tenantId: string,
): Promise<Array<BudgetAccount>> {
  const tables = await listReconcileTables(db, {
    tenantIds: [tenantId],
    limit: MAX_TABLES,
  });
  if (tables.length >= MAX_TABLES) {
    throw new Error(`crm_tables: ${MAX_TABLES} reports or more`);
  }
  const accounts = new Map<string, BudgetAccount>();
  for (const table of tables) {
    const account = accountOf(table);
    if (account && !accounts.has(account.key)) {
      accounts.set(account.key, account);
    }
  }
  return [...accounts.values()];
}

/** The report's ad account, or null for a client out of service or a report without one. */
function accountOf(table: ListedTable): BudgetAccount | null {
  const platform = platformFor(table.integration_type);
  const settings = table.integration_settings ?? {};
  const accountId =
    platform === "google"
      ? googleCustomerId(settings.customer_id)
      : metaAccountPath(settings.ad_account_id);
  if (
    !platform ||
    !accountId ||
    !table.client_id ||
    !CLIENT_STATUSES.includes(table.client_status ?? "")
  ) {
    return null;
  }
  return {
    key: `${platform}:${accountId}`,
    platform,
    accountId,
    clientId: table.client_id,
    clientName: table.client_name ?? "לקוח ללא שם",
    table,
  };
}
