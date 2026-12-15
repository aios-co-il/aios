/** One chat a step sends to, and the lead or client row it was read from. */
export type SingleChat = { chatId: string; contactRecord: any };

/**
 * The chat a single-recipient step sends to, by `phone_mode` (or the legacy
 * `send_to_type`): a fixed or field group, a manual or field phone, else
 * the lead's or client's phone.
 */
export async function resolveSingleChat(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
): Promise<SingleChat> {
  const {
    send_to_type,
    manual_phone,
    manual_group_id,
    phone_mode,
    phone_field,
    group_id_field,
  } = config;

  if (phone_mode === "group_manual" && manual_group_id) {
    return { chatId: asGroupChatId(manual_group_id), contactRecord: null };
  }
  if (phone_mode === "group_field") {
    return {
      chatId: groupFieldChatId(data, group_id_field || "group_id"),
      contactRecord: null,
    };
  }
  if (phone_mode === "manual" && manual_phone) {
    return {
      chatId: manual_phone.includes("@g.us")
        ? manual_phone
        : phoneChatId(manual_phone),
      contactRecord: null,
    };
  }
  if (send_to_type === "manual_group" && manual_group_id) {
    return { chatId: asGroupChatId(manual_group_id), contactRecord: null };
  }
  if (send_to_type === "manual_phone" && manual_phone) {
    return { chatId: phoneChatId(manual_phone), contactRecord: null };
  }
  if (
    (phone_mode === "field" || (!phone_mode && phone_field)) &&
    phone_field &&
    data?.[phone_field]
  ) {
    return { chatId: phoneFieldChatId(data, phone_field), contactRecord: null };
  }
  return await contactChat(supabase, data, tenantId);
}

/** A group id with its `@g.us` suffix. */
function asGroupChatId(groupId: string): string {
  return groupId.includes("@g.us") ? groupId : `${groupId}@g.us`;
}

/** An Israeli `972…@c.us` chat id from the phone's last nine digits. */
function phoneChatId(phone: string): string {
  const cleanPhone = phone.replace(/\D/g, "");
  const last9 = cleanPhone.slice(-9);
  return `972${last9}@c.us`;
}

/**
 * The group named by the payload field; a group message's own chat wins
 * when the field is the default or holds no group id.
 */
function groupFieldChatId(data: any, fieldKey: string): string {
  const rawFieldValue = data?.[fieldKey];
  const fieldValue =
    data?.contact_type === "group" &&
    data?.group_chat_id &&
    (fieldKey === "group_id" ||
      !rawFieldValue ||
      !String(rawFieldValue).includes("@g.us"))
      ? data.group_chat_id
      : rawFieldValue;
  if (!fieldValue) {
    throw new Error(`לא נמצא מזהה קבוצה בשדה ${fieldKey}`);
  }
  const v = String(fieldValue).trim();
  return v.includes("@g.us") ? v : `${v}@g.us`;
}

/** The phone or group the payload field holds. */
function phoneFieldChatId(data: any, phoneField: string): string {
  const fieldValue = String(data[phoneField]).trim();
  const fieldKey = String(phoneField).toLowerCase();
  const shouldTreatAsGroup =
    data?.contact_type === "group" ||
    fieldKey.includes("group") ||
    fieldValue.includes("@g.us");
  if (shouldTreatAsGroup) {
    return fieldValue.includes("@g.us") ? fieldValue : `${fieldValue}@g.us`;
  }
  return phoneChatId(fieldValue);
}

/** The lead's or client's phone, else the payload's own phone. */
async function contactChat(
  supabase: any,
  data: any,
  tenantId: string,
): Promise<SingleChat> {
  let contactPhone: string | null = null;
  let contactRecord: any = null;
  if (data.lead_id || data.id) {
    const leadId = data.lead_id || data.id;
    const { data: lead } = await supabase
      .from("leads")
      .select("id, phone, contact_name, company_name")
      .eq("id", leadId)
      .eq("tenant_id", tenantId)
      .single();
    contactRecord = lead;
    contactPhone = lead?.phone;
  } else if (data.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("id, phone, contact_name, name")
      .eq("id", data.client_id)
      .single();
    contactRecord = client;
    contactPhone = client?.phone;
  }
  // Fallback: use phone directly from data (manual test / webhook)
  if (!contactPhone && data.phone) {
    contactPhone = data.phone;
  }
  if (!contactPhone) {
    throw new Error("לא נמצא מספר טלפון לשליחה");
  }
  return { chatId: phoneChatId(contactPhone), contactRecord };
}
