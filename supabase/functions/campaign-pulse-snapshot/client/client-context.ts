/* eslint-disable @typescript-eslint/no-explicit-any */
import type { OffReportSpend } from "../../_shared/pulse/report-off-spending.ts";
import type { pulseClientWindows } from "../client-windows.ts";
import type { ClientReportTables } from "../tenant/report-tables.ts";

/** What scoring one org's clients shares across them. */
export type ClientPulseContext = {
  supabase: any;
  tenantId: string;
  setting: any;
  now: Date;
  windows: ReturnType<typeof pulseClientWindows>;
  metaToken: string | null;
  /** Live Meta reads made so far in this run (capped in meta-change.ts). */
  metaBudget: { calls: number };
  reportTables: ClientReportTables;
  activeTablesByClient: Map<string, Array<any>>;
  latestCallByClient: Map<string, any>;
  clientCallDataAvailable: boolean;
  stoppedByClient: Map<string, number>;
  /**
   * Switched-off tables that still spend, read by report_off_spending alone
   * (AIO-501): never a snapshot flag, which the digest counts and the
   * connection_lost rule matches by text.
   */
  offReportSpendByClient: Map<string, Array<OffReportSpend>>;
};
