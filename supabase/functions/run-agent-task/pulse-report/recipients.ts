import { normalizeNotifyPhone } from "../../_shared/carmen-notify-target.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";
import type { PulseReportJob } from "./types.ts";

/** One person of the task's org and the clients their report covers (null: the whole org). */
export type PulseReportRecipient = {
  name: string;
  phone: string | null;
  clientIds: Array<string> | null;
};

/**
 * The job's people, read from the task's own tenant. Any member can save a
 * task, so the whole-org report goes only to an owner; anyone else listed for
 * it comes back in `refused`, with ids this tenant doesn't have.
 */
export async function loadPulseReportRecipients(
  supabase: DbClient,
  tenantId: string,
  job: PulseReportJob,
): Promise<{
  recipients: Array<PulseReportRecipient>;
  refused: Array<string>;
}> {
  const ids = [...new Set([...job.campaigner_ids, ...job.whole_org_ids])];
  const [campaigners, links, staff] = await Promise.all([
    supabase
      .from("campaigners")
      .select("id, full_name, phone")
      .eq("tenant_id", tenantId)
      .eq("active", true)
      .in("id", ids),
    supabase
      .from("client_team")
      .select("campaigner_id, client_id, campaigners!inner(tenant_id)")
      .eq("campaigners.tenant_id", tenantId)
      .in("campaigner_id", job.campaigner_ids),
    supabase.rpc("carmen_report_staff", { p_tenant_id: tenantId }),
  ]);
  const error = campaigners.error ?? links.error ?? staff.error;
  if (error) {
    throw error;
  }
  const ownerPhones = new Set(
    (staff.data ?? [])
      .filter((member) => member.is_owner)
      .map((member) => normalizeNotifyPhone(member.phone))
      .filter(Boolean),
  );
  const people = new Map(
    (campaigners.data ?? []).map((person) => [
      person.id,
      { name: person.full_name, phone: normalizeNotifyPhone(person.phone) },
    ]),
  );
  const recipients: Array<PulseReportRecipient> = [];
  const refused: Array<string> = [];
  for (const id of ids) {
    const person = people.get(id);
    if (!person) {
      refused.push(id);
    } else if (!job.whole_org_ids.includes(id)) {
      const clientIds = (links.data ?? [])
        .filter((link) => link.campaigner_id === id)
        .map((link) => link.client_id);
      recipients.push({ ...person, clientIds });
    } else if (person.phone && ownerPhones.has(person.phone)) {
      recipients.push({ ...person, clientIds: null });
    } else {
      refused.push(person.name);
    }
  }
  return { recipients, refused };
}
