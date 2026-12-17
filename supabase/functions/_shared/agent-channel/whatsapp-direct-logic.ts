// Pure helpers for WhatsApp → direct channel routing (unit-tested under node).
import {
  formatDirectAgentReply,
  formatWhatsAppOutbound,
} from "../whatsapp-channel/outbound.ts";
import { DIRECT_PROVIDER_HEBREW } from "../whatsapp-channel/direct-route-label.ts";

export type WhatsAppDirectProvider = "claude" | "cursor" | "grok";

export type WhatsAppReplyTarget = {
  integration_id: string;
  phone_number: string;
  connection_user_id: string;
};

const TRIGGERS: Array<{ provider: WhatsAppDirectProvider; pattern: RegExp }> = [
  {
    provider: "claude",
    pattern: /^\s*(?:קלוד|claude)(?=$|[\s,:.!?\-–—])[\s,:.!?\-–—]*/i,
  },
  {
    provider: "cursor",
    pattern: /^\s*(?:קרסר|cursor)(?=$|[\s,:.!?\-–—])[\s,:.!?\-–—]*/i,
  },
  {
    provider: "grok",
    pattern: /^\s*(?:גרוק|grok)(?=$|[\s,:.!?\-–—])[\s,:.!?\-–—]*/i,
  },
];

const OWNER_ROLES = new Set(["owner", "super_admin"]);
export const LABEL: Record<WhatsAppDirectProvider, string> = {
  ...DIRECT_PROVIDER_HEBREW,
};

export function parseWhatsAppDirectCommand(
  text: string | null | undefined,
): { provider: WhatsAppDirectProvider; content: string } | null {
  const raw = String(text || "");
  for (const { provider, pattern } of TRIGGERS) {
    const match = raw.match(pattern);
    if (!match) {
      continue;
    }
    const content = raw.slice(match[0].length).trim();
    return content ? { provider, content } : null;
  }
  return null;
}

function phoneTail(value: unknown): string {
  return String(value || "")
    .replace(/\D/g, "")
    .slice(-9);
}

/** Only the WhatsApp connection owner, writing from one of their own phones, may open a direct channel. */
export function isOwnerSender(args: {
  senderPhone: string;
  ownerPhones: Array<string | null | undefined>;
  roles: Array<string>;
}): boolean {
  const sender = phoneTail(args.senderPhone);
  return (
    sender.length === 9 &&
    args.ownerPhones.some((phone) => phoneTail(phone) === sender) &&
    args.roles.some((role) => OWNER_ROLES.has(role))
  );
}

export function whatsAppReplyText(
  provider: string,
  content: string,
  displayLabel?: string | null,
): string {
  if (displayLabel?.trim()) {
    return formatDirectAgentReply(displayLabel.trim(), content);
  }
  // "מענה" avoids re-triggering קלוד/גרוק/קרסר when our own reply is echoed inbound.
  void provider;
  return formatWhatsAppOutbound(content, {
    displayName: "מענה",
    prefixLine: true,
  });
}
