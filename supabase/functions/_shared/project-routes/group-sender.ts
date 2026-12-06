/**
 * Who wrote a message in a group bound to a Claude project (aios#1624): the sender's real
 * phone (a WhatsApp LID is resolved through wa_lid_map), the name AIOS knows for that phone,
 * and the WhatsApp display name, so the project can tell group members apart.
 */
import type { DbClient } from "../supabase-clients.ts";
import { resolveCarmenIdentityPhone } from "../carmen/identity-phone.ts";
import { phonesMatch, phoneTail } from "../carmen-group-sender.ts";

/** A group message's author as the project sees it. */
export type GroupSender = {
  /** Digits only; null when WhatsApp gave no resolvable phone. */
  phone: string | null;
  /** The name an AIOS contact list holds for that phone. */
  knownName: string | null;
  /** The name the author shows in WhatsApp. */
  whatsappName: string | null;
};

/** Resolves the author's phone and the AIOS name for it; a failed lookup leaves the name out. */
export async function resolveGroupSender(
  sb: DbClient,
  args: {
    tenantId: string;
    authorPhone: string | null;
    senderName: string | null;
  },
): Promise<GroupSender> {
  const whatsappName = args.senderName?.trim() || null;
  const phone = args.authorPhone
    ? (await resolveCarmenIdentityPhone(
        { from: () => sb.from("wa_lid_map") },
        args.authorPhone,
      )) || null
    : null;
  if (!phone || !phoneTail(phone)) {
    return { phone, knownName: null, whatsappName };
  }
  const knownName = await knownNameOf(sb, args.tenantId, phone);
  return { phone, knownName, whatsappName };
}

/**
 * The name AIOS holds for the phone, first match wins: Carmen's contacts, then staff, then
 * client contacts. A failed lookup is logged and counts as no name.
 */
async function knownNameOf(
  sb: DbClient,
  tenantId: string,
  phone: string,
): Promise<string | null> {
  const like = `%${phoneTail(phone)}`;
  const lookups = [
    async () => {
      const { data, error } = await sb
        .from("carmen_whatsapp_identities")
        .select("phone, display_name")
        .eq("tenant_id", tenantId)
        .ilike("phone", like)
        .limit(5);
      return {
        error,
        rows: (data ?? []).map((r) => ({
          phone: r.phone,
          name: r.display_name,
        })),
      };
    },
    async () => {
      const { data, error } = await sb
        .from("campaigners")
        .select("phone, full_name")
        .eq("tenant_id", tenantId)
        .ilike("phone", like)
        .limit(5);
      return {
        error,
        rows: (data ?? []).map((r) => ({ phone: r.phone, name: r.full_name })),
      };
    },
    async () => {
      const { data, error } = await sb
        .from("client_contacts")
        .select("phone, contact_name")
        .eq("tenant_id", tenantId)
        .ilike("phone", like)
        .limit(5);
      return {
        error,
        rows: (data ?? []).map((r) => ({
          phone: r.phone,
          name: r.contact_name,
        })),
      };
    },
  ];
  for (const lookup of lookups) {
    const { error, rows } = await lookup();
    if (error) {
      console.error(
        `[project-routes] sender name lookup failed: ${error.message}`,
      );
      continue;
    }
    const name = rows
      .find((row) => phonesMatch(row.phone, phone))
      ?.name?.trim();
    if (name) {
      return name;
    }
  }
  return null;
}

/**
 * The sender as the message line names them: "פליקס כהן (0521234567, בוואטסאפ: Felix)".
 * Without an AIOS name the WhatsApp name leads; with neither, "לא מזוהה".
 */
export function senderLabel(sender: GroupSender): string {
  const name = sender.knownName ?? sender.whatsappName ?? "לא מזוהה";
  const details = [
    sender.phone,
    sender.knownName &&
    sender.whatsappName &&
    sender.whatsappName !== sender.knownName
      ? `בוואטסאפ: ${sender.whatsappName}`
      : null,
  ].filter(Boolean);
  return details.length > 0 ? `${name} (${details.join(", ")})` : name;
}
