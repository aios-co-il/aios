// The client's campaigners on its team today: active, with a phone, one
// recipient per phone.
import type { Recipient, WorkerClient } from "./client-row.ts";

/** The campaigner a client_team row embeds (many-to-one, so one object). */
type TeamCampaigner = {
  id: string;
  full_name: string | null;
  phone: string | null;
  active: boolean | null;
} | null;

/** Active campaigners of the client's current team, deduplicated by phone. */
export async function getActiveCampaigners(
  supabase: WorkerClient,
  clientId: string,
): Promise<Array<Recipient>> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("client_team")
    .select("campaigner_id, campaigners(id, full_name, phone, active)")
    .eq("client_id", clientId)
    .or(`start_date.is.null,start_date.lte.${today}`)
    .or(`end_date.is.null,end_date.gte.${today}`);
  if (error) {
    throw error;
  }

  const recipients: Array<Recipient> = [];
  const seenPhones = new Set<string>();
  for (const row of data || []) {
    const campaigner = row.campaigners as unknown as TeamCampaigner;
    if (!campaigner?.active || !campaigner?.phone) {
      continue;
    }
    const phone = String(campaigner.phone).trim();
    if (!phone || seenPhones.has(phone)) {
      continue;
    }
    seenPhones.add(phone);
    recipients.push({
      id: campaigner.id,
      full_name: String(campaigner.full_name || ""),
      phone,
    });
  }
  return recipients;
}
