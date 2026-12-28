// Who a list send goes to: each Israeli phone once, without the people who got
// this exact text from the line already, or are about to.
import { normalizePhone } from "../../_shared/broadcast/template/template-vars.ts";
import type { DbClient } from "../../_shared/supabase-clients.ts";

type ListInput = {
  tenantId: string;
  integrationId: string;
  message: string;
  phones: Array<string>;
};

export type ListRecipients = {
  phones: Array<string>;
  /** How many were left out because the text reached them, or will. */
  alreadyGot: number;
  invalid: Array<string>;
};

/** Sorts the asked phones into those to send to and those left out. */
export async function listRecipients(
  db: Pick<DbClient, "rpc">,
  { tenantId, integrationId, message, phones }: ListInput,
): Promise<ListRecipients> {
  const invalid: Array<string> = [];
  const asked = new Set<string>();
  for (const typed of phones) {
    const phone = israeliPhone(typed);
    if (phone) {
      asked.add(phone);
    } else {
      invalid.push(typed);
    }
  }
  const { data, error } = await db.rpc("line_text_recipients", {
    p_tenant_id: tenantId,
    p_integration_id: integrationId,
    p_text: message,
    p_include_waiting: true,
  });
  if (error) {
    throw error;
  }
  const got = new Set((data ?? []).map((row) => normalizePhone(row.phone)));
  const left = [...asked].filter((phone) => !got.has(phone));
  return { phones: left, alreadyGot: asked.size - left.length, invalid };
}

/** The phone as 972…, or null: broadcasts add 972 to any other country's number. */
function israeliPhone(typed: string): string | null {
  const international = /^\s*(\+|00)/.test(typed);
  if (international && !/^\s*(\+|00)[\s-]*972/.test(typed)) {
    return null;
  }
  const phone = normalizePhone(typed)?.replace(/^9720/, "972") ?? "";
  return /^972\d{8,9}$/.test(phone) ? phone : null;
}
