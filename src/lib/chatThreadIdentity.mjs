/**
 * WhatsApp identifies a conversation by phone number, while CRM messages may
 * additionally carry a lead_id or client_id. Build one identity filter so the
 * same thread is rendered from Chat, Leads, and Clients.
 */
export function normalizeChatThreadPhone(phone) {
  const raw = String(phone ?? "").trim();
  // A UUID (lead/client id) must never be treated as a phone number, otherwise
  // its digits would match an unrelated conversation.
  if (/[a-zA-Z]/.test(raw)) {
    return "";
  }

  const digits = raw.replace(/\D/g, "").replace(/^00/, "");
  const withoutCountryCode = digits.startsWith("972")
    ? digits.slice(3)
    : digits;
  const local = withoutCountryCode.replace(/^0/, "");
  return local.length >= 9 ? local.slice(-9) : "";
}

/**
 * The exact `sender_phone` values one phone is stored under, for writes: an
 * exact match uses the (tenant_id, sender_phone) index, the suffix match of
 * `buildChatThreadFilter` cannot. Empty for anything that is not a phone.
 */
export function chatThreadPhoneVariants(phone) {
  const local = normalizeChatThreadPhone(phone);
  if (!local) {
    return [];
  }

  const digits = String(phone).replace(/\D/g, "").replace(/^00/, "");
  const variants = [digits, `+${digits}`];
  const isIsraeli = /^(972|0)/.test(digits) || digits.length === 9;
  if (isIsraeli) {
    variants.push(`972${local}`, `+972${local}`, `0${local}`, local);
  }
  return [...new Set(variants)];
}

export function buildChatThreadFilter({ contactId, contactType, phone }) {
  if (contactType === "group") {
    return `group_id.eq.${contactId}`;
  }

  const phoneTail = normalizeChatThreadPhone(phone);
  const phoneFilter = phoneTail ? `sender_phone.ilike.%${phoneTail}` : "";

  if (contactType === "unknown") {
    return phoneFilter;
  }

  const entityColumn = contactType === "client" ? "client_id" : "lead_id";
  return [`${entityColumn}.eq.${contactId}`, phoneFilter]
    .filter(Boolean)
    .join(",");
}
