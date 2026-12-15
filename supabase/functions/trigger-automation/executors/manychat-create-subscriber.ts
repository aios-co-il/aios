import {
  isValidSubscriberId,
  readManyChatApiKey,
} from "../manychat/integration.ts";
import { createLeadSubscriber } from "../manychat/lead-subscriber/create.ts";
import { handleFailedCreate } from "../manychat/lead-subscriber/failed-create.ts";
import { findFirstBySystemPhone } from "../manychat/lead-subscriber/find.ts";
import {
  leadPhoneCandidates,
  readSubscriberLead,
  saveLeadSubscriberId,
} from "../manychat/lead-subscriber/lead.ts";
import { addLeadTag, hasLeadTag } from "../manychat/lead-subscriber/tag.ts";
import {
  getPhoneNumberFieldIdMC,
  setPhoneCustomFieldMC,
} from "../manychat/phone-field.ts";
import { findSubscriberByCustomFieldMC } from "../manychat/subscriber-lookup.ts";

/** By system phone first, then by the phone_number custom field. */
async function findLeadSubscriber(
  supabase: any,
  apiKey: string,
  tenantId: string,
  phoneCandidates: Array<string>,
): Promise<string | null> {
  const found = await findFirstBySystemPhone(apiKey, phoneCandidates);
  if (found) {
    return found;
  }
  const fieldId = await getPhoneNumberFieldIdMC(apiKey, supabase, tenantId);
  if (!fieldId) {
    return null;
  }
  return findSubscriberByCustomFieldMC(apiKey, fieldId, phoneCandidates);
}

async function createAndLink(
  supabase: any,
  apiKey: string,
  lead: any,
  tagId: any,
  phoneCandidates: Array<string>,
  tenantId: string,
) {
  const whatsappPhone = "+972" + lead.phone.replace(/\D/g, "").slice(-9);
  const contactName = lead.contact_name || lead.company_name || "Unknown";
  const createResult = await createLeadSubscriber(
    apiKey,
    contactName,
    whatsappPhone,
  );
  if (createResult.status !== "success" || !createResult.data?.id) {
    return handleFailedCreate(
      supabase,
      apiKey,
      lead,
      phoneCandidates,
      tagId,
      createResult,
      tenantId,
    );
  }
  const subscriberId: string = createResult.data.id.toString();
  await setPhoneCustomFieldMC(apiKey, subscriberId, whatsappPhone);
  await saveLeadSubscriberId(supabase, lead.id, subscriberId, tenantId);
  if (!hasLeadTag(tagId)) {
    return {
      success: true,
      subscriber_id: subscriberId,
      message: "Subscriber created successfully",
    };
  }
  const tagResult = await addLeadTag(apiKey, subscriberId, tagId);
  return {
    success: true,
    subscriber_id: subscriberId,
    tag_id: tagId,
    tag_result: tagResult,
    message: "Subscriber created and tag added",
  };
}

/** The "create ManyChat subscriber" step: link the lead, else create one. */
export async function executeCreateManychatSubscriber(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const { manychat_tag_id } = config;
  const apiKey = await readManyChatApiKey(supabase, tenantId);
  const lead = await readSubscriberLead(supabase, data, tenantId);

  if (isValidSubscriberId(lead.manychat_subscriber_id)) {
    if (hasLeadTag(manychat_tag_id)) {
      await addLeadTag(apiKey, lead.manychat_subscriber_id, manychat_tag_id);
    }
    return {
      success: true,
      subscriber_id: lead.manychat_subscriber_id,
      message: "Subscriber already exists, tag added if configured",
    };
  }
  if (!lead.phone) {
    throw new Error("לליד אין מספר טלפון");
  }
  const phoneCandidates = leadPhoneCandidates(lead.phone);
  const found = await findLeadSubscriber(
    supabase,
    apiKey,
    tenantId,
    phoneCandidates,
  );
  if (!found) {
    return createAndLink(
      supabase,
      apiKey,
      lead,
      manychat_tag_id,
      phoneCandidates,
      tenantId,
    );
  }
  await saveLeadSubscriberId(supabase, lead.id, found, tenantId);
  if (hasLeadTag(manychat_tag_id)) {
    await addLeadTag(apiKey, found, manychat_tag_id);
  }
  return {
    success: true,
    subscriber_id: found,
    message: "Found existing subscriber in ManyChat, linked to lead",
  };
}
