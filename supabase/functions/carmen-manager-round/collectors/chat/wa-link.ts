/**
 * Where an alert sends staff to answer the client: the chat itself in
 * WhatsApp. A direct chat opens with wa.me; a group with its saved invite
 * link, else it is named. The AIOS chat page stays last, as a fallback.
 */

/** A tenant's WhatsApp group as an alert names it. */
export type GroupInfo = { name: string | null; invite: string | null };

/** What the run knows to link a chat: groups by group_chat_id, phones by client. */
export type ChatDirectory = {
  groups: ReadonlyMap<string, GroupInfo>;
  /** The phones on each client's card and its contacts, as stored. */
  phones: ReadonlyMap<string, Array<string>>;
};

/** What an alert links: the chat in WhatsApp, or the group's name. */
export type WhatsAppTarget =
  { kind: "url"; url: string } | { kind: "group_name"; name: string };

/** The thread an alert is about, as far as its link needs it. */
export type LinkedThread = { key: string; clientId: string };

/** The WhatsApp target of a thread, or null when there is none. */
export type WhatsAppLink = (thread: LinkedThread) => WhatsAppTarget | null;

const INVITE = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/;
const NAME_MAX = 60;

/** The WhatsApp target for thread keys `dm:<line>:<match key>` and `group:<chat id>`. */
export function whatsappLink(directory: ChatDirectory): WhatsAppLink {
  return (thread) => {
    if (thread.key.startsWith("dm:")) {
      const key = thread.key.split(":").at(-1) ?? "";
      const phones = directory.phones.get(thread.clientId) ?? [];
      return phones.some((phone) => israeliNational(phone) === key)
        ? { kind: "url", url: `https://wa.me/972${key}` }
        : null;
    }
    if (!thread.key.startsWith("group:")) {
      return null;
    }
    const group = directory.groups.get(thread.key.slice("group:".length));
    const invite = group?.invite?.trim() ?? "";
    if (INVITE.test(invite)) {
      return { kind: "url", url: invite };
    }
    const name = cleanName(group?.name);
    return name ? { kind: "group_name", name } : null;
  };
}

/**
 * The 9 national digits of an Israeli number written 972… or 0…, else null:
 * the thread key keeps only the last 9 digits, which a foreign number shares
 * with a different Israeli one.
 */
function israeliNational(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (/^972\d{9}$/.test(digits)) {
    return digits.slice(3);
  }
  return /^0\d{9}$/.test(digits) ? digits.slice(1) : null;
}

/** No WhatsApp target for any thread (tests, and runs without the group read). */
export function noWhatsAppLink(): WhatsAppTarget | null {
  return null;
}

/**
 * The alert's closing text: " – בוואטסאפ: <link>" or " – בקבוצת הוואטסאפ:
 * <name>" (unquoted: the brief shortens quoted passages), then the AIOS chat page in brackets; only the page without a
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
    : ` – בקבוצת הוואטסאפ: ${target.name}${app}`;
}

/** A group name fit for one line: no quotes, brackets or line breaks, at most NAME_MAX. */
function cleanName(name: string | null | undefined): string {
  const flat = (name ?? "").replace(/["\r\n()]+/g, " ").replace(/\s+/g, " ");
  return flat.trim().slice(0, NAME_MAX).trim();
}
