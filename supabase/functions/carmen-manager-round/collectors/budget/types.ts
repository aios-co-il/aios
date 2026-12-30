/** Shapes the budget collector's readers, rules and finding text share. */
import type { ListedTable } from "../../../_shared/reconcile/types.ts";
import type { ReconcilePlatform } from "../../../_shared/reconcile/run-status.ts";

/** One ad account of the tenant's active reports, read once whatever number of reports show it. */
export type BudgetAccount = {
  /** `<platform>:<account id>`. */
  key: string;
  platform: ReconcilePlatform;
  accountId: string;
  clientId: string;
  clientName: string;
  /** The report whose connection reads the account. */
  table: ListedTable;
};

/** One change of one budget, as the platform's change history tells it. */
export type BudgetEvent = {
  /** The campaign, ad set or (Google) campaign budget changed. */
  objectId: string;
  objectName: string;
  /** Every id AIOS's action log may name this change by. */
  loggedIds: Array<string>;
  /** ISO time of the change. */
  at: string;
  /** Amounts in the account's currency, major units. */
  from: number;
  to: number;
  currency: string;
  /** Lifetime budgets are a total, all others are per day. */
  lifetime: boolean;
  /** Meta user id or Google email; null when the platform itself changed it. */
  actorKey: string | null;
  actorName: string | null;
  /** The tool the change came through, as the platform names it. */
  via: string | null;
};

/** An account whose change history was read in full. */
export type AccountHistory = {
  account: BudgetAccount;
  events: Array<BudgetEvent>;
};

/** Who changed a budget: AIOS on our request, a person we know, or nobody we know. */
export type Doer = "aios" | "team" | "unknown";
