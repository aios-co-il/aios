/**
 * Where an alert sends staff to answer the client: the chat itself in
 * WhatsApp. A direct chat opens with wa.me; a group with its saved invite
 * link, else it is named. The AIOS chat page stays last, as a fallback.
 */

/** A tenant's WhatsApp group as an alert names it. */
export type GroupInfo = { name: string | null; invite: string | null };

/** The tenant's groups by group_chat_id. */
export type GroupDirectory = ReadonlyMap<string, GroupInfo>;

/** What an alert links: the chat in WhatsApp, or the group's name. */
export type WhatsAppTarget =
  { kind: "url"; url: string } | { kind: "group_name"; name: string };

/** The WhatsApp target of a thread, or null when there is none. */
export type WhatsAppLink = (threadKey: string) => WhatsAppTarget | null;

const INVITE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/;
/** A phone_match_key (the last 9 digits) of an Israeli mobile number. */
const ISRAELI_MOBILE_KEY = /^5\d{8}$/;
const NAME_MAX = 60;

/** The WhatsApp target for thread keys `dm:<line>:<match key>` and `group:<chat id>`. */
export function whatsappLink(groups: GroupDirectory): WhatsAppLink {
  return (threadKey) => {
    if (threadKey.startsWith("dm:")) {
      const key = threadKey.split(":").at(-1) ?? "";
      return ISRAELI_MOBILE_KEY.test(key)
        ? { kind: "url", url: `https://wa.me/972${key}` }
        : null;
    }
    if (!threadKey.startsWith("group:")) {
      return null;
    }
    const group = groups.get(threadKey.slice("group:".length));
    const invite = group?.invite?.trim() ?? "";
    if (INVITE.test(invite)) {
      return { kind: "url", url: invite };
    }
    const name = cleanName(group?.name);
    return name ? { kind: "group_name", name } : null;
  };
}

/** No WhatsApp target for any thread (tests, and runs without the group read). */
export function noWhatsAppLink(): WhatsAppTarget | null {
  return null;
}

/**
 * The alert's closing text: " – בוואטסאפ: <link>" or " – בקבוצת הוואטסאפ
 * "<name>"", then the AIOS chat page in brackets; only the page without a
 * WhatsApp target; nothing without either.
 */
export function openChatText(
  target: WhatsAppTarget | null,
  appLink: string | null,
): string {
  if (!target) {
    return appLink ? ` – לצ׳אט: ${appLink}` : "";
  }
  const app = appLink ? ` (במערכת: ${appLink})` : "";
  return target.kind === "url"
    ? ` – בוואטסאפ: ${target.url}${app}`
    : ` – בקבוצת הוואטסאפ "${target.name}"${app}`;
}

/** A group name fit for one line: no quotes or line breaks, at most NAME_MAX. */
function cleanName(name: string | null | undefined): string {
  const flat = (name ?? "").replace(/["\r\n]+/g, " ").replace(/\s+/g, " ");
  return flat.trim().slice(0, NAME_MAX).trim();
}
