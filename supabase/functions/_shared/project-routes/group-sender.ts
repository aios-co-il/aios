/**
 * Who wrote a message in a group bound to a Claude project (aios#1624): the sender's real
 * phone (a WhatsApp LID is resolved through wa_lid_map), the name AIOS knows for that phone,
 * and the WhatsApp display name, so the project can tell group members apart.
 */
import type { DbClient } from "../supabase-clients.ts";
import { resolveCarmenIdentityPhone } from "../carmen/identity-phone.ts";
import { phonesMatch, phoneTail } from "../carmen-group-sender.ts";

/**
 * Who the author is to the project: the route's owner (a phone in its allowed_phones), the
 * agency's team (a campaigner), a client's contact, or someone AIOS does not know.
 */
export type GroupSenderRole = "owner" | "team" | "client" | "unknown";

/** A group message's author as the project sees it. */
export type GroupSender = {
  /** Digits only; null when WhatsApp gave no resolvable phone. */
  phone: string | null;
  /** The name an AIOS contact list holds for that phone. */
  knownName: string | null;
  /** The name the author shows in WhatsApp. */
  whatsappName: string | null;
  role: GroupSenderRole;
};

/** Resolves the author's phone and the AIOS name for it; a failed lookup leaves the name out. */
export async function resolveGroupSender(
  sb: DbClient,
  args: {
    tenantId: string;
    authorPhone: string | null;
    senderName: string | null;
    /** The route's allowed_phones: a sender with one of them is its owner. */
    ownerPhones: ReadonlyArray<string>;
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
    return { phone, knownName: null, whatsappName, role: "unknown" };
  }
  const known = await knownContactOf(sb, args.tenantId, phone);
  const isOwner = args.ownerPhones.some((owner) => phonesMatch(owner, phone));
  return {
    phone,
    knownName: known?.name ?? null,
    whatsappName,
    role: isOwner ? "owner" : (known?.role ?? "unknown"),
  };
}

/** A phone AIOS knows: the name it holds and what that contact list makes them. */
type KnownContact = { name: string; role: "team" | "client" };

/** One contact-list row that may hold the phone. */
type ContactRow = {
  phone: string | null;
  name: string | null;
  role: KnownContact["role"];
};

/**
 * The name AIOS holds for the phone, first match wins: Carmen's contacts (all campaigners),
 * then staff, then client contacts. A failed lookup is logged and counts as no match.
 */
async function knownContactOf(
  sb: DbClient,
  tenantId: string,
  phone: string,
): Promise<KnownContact | null> {
  const like = `%${phoneTail(phone)}`;
  const lookups = [
    async () => {
      const { data, error } = await sb
        .from("carmen_whatsapp_identities")
        .select("phone, display_name, entity_type")
        .eq("tenant_id", tenantId)
        .ilike("phone", like)
        .limit(5);
      return {
        error,
        rows: (data ?? []).map((r): ContactRow => ({
          phone: r.phone,
          name: r.display_name,
          // Only a campaigner identity is the team; any other kind gets the narrower role.
          role: r.entity_type === "campaigner" ? "team" : "client",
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
        rows: (data ?? []).map((r): ContactRow => ({
          phone: r.phone,
          name: r.full_name,
          role: "team",
        })),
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
        rows: (data ?? []).map((r): ContactRow => ({
          phone: r.phone,
          name: r.contact_name,
          role: "client",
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
    const row = rows.find((r) => phonesMatch(r.phone, phone));
    const name = row?.name?.trim();
    if (row && name) {
      return { name, role: row.role };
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
