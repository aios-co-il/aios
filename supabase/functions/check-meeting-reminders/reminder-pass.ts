/** One reminder kind over the leads its query found: each tenant's leads in turn, a tenant's failure kept as an error. */
import {
  leadsByTenant,
  type ReminderLead,
  type ReminderResult,
} from "./reminder-lead.ts";
import {
  processTenantReminders,
  type TenantReminderOptions,
} from "./tenant-reminders.ts";

type Found = { data: unknown; error: { message: string } | null };

export async function runReminderPass(
  found: Found,
  queryLabel: string,
  base: Omit<TenantReminderOptions, "tenantId" | "leads" | "results">,
  results: Array<ReminderResult>,
): Promise<void> {
  if (found.error) {
    base.errors.push(`${queryLabel} query error: ${found.error.message}`);
    return;
  }
  const leads = found.data as Array<ReminderLead> | null;
  if (!leads || leads.length === 0) {
    return;
  }
  for (const [tenantId, tenantLeads] of Object.entries(leadsByTenant(leads))) {
    try {
      await processTenantReminders({
        ...base,
        tenantId,
        leads: tenantLeads,
        results,
      });
    } catch (err: unknown) {
      base.errors.push(
        `Tenant ${tenantId} error: ${err instanceof Error ? err.message : "Unknown error"}`,
      );
    }
  }
}
