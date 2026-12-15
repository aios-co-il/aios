import { withManyChatDestinationLock } from "../../_shared/manychat-destination-lock.ts";
import { ensureManyChatPhoneCustomFieldMC } from "../manychat/phone-field.ts";
import { type ManyChatSendContext } from "../manychat/send-whatsapp/context.ts";
import { readManyChatApiKey } from "../manychat/integration.ts";
import {
  deliverBySendFlow,
  deliverByTag,
  type ManyChatDelivery,
} from "../manychat/send-whatsapp/deliver.ts";
import {
  buildFieldUpdates,
  resolvedFieldsOf,
  syncFieldsBeforeSend,
} from "../manychat/send-whatsapp/field-updates.ts";
import { resolveSubscriberId } from "../manychat/send-whatsapp/resolve-subscriber.ts";

function explicitPhoneField(config: any): string {
  return typeof config.phone_field === "string"
    ? config.phone_field.trim()
    : "";
}

async function executeSendWhatsappCore(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const { manychat_tag_id, manychat_flow_ns } = config;
  const apiKey = await readManyChatApiKey(supabase, tenantId);
  const phoneField = explicitPhoneField(config);
  // Lead→client alerts pass phone_field=client_phone with no client or lead id:
  // that phone wins over the CRM record. Only an explicit phone_field counts.
  const destination =
    phoneField && data?.[phoneField] != null && String(data[phoneField]).trim()
      ? String(data[phoneField]).trim()
      : null;
  const ctx: ManyChatSendContext = {
    supabase,
    apiKey,
    tenantId,
    phoneField,
    contactPhone: destination,
    contactRecord: null,
    contactType: null,
  };
  const subscriberId = await resolveSubscriberId(ctx, data);
  await ensureManyChatPhoneCustomFieldMC(
    apiKey,
    subscriberId,
    ctx.contactPhone ?? "",
  );

  const subscriberIdNum = Number(subscriberId);
  if (!Number.isFinite(subscriberIdNum)) {
    throw new Error(`Subscriber ID לא תקין (לא מספר): ${subscriberId}`);
  }
  const fieldUpdates = buildFieldUpdates(config, data);
  await syncFieldsBeforeSend(apiKey, subscriberIdNum, fieldUpdates);

  const delivery: ManyChatDelivery = {
    apiKey,
    subscriberIdNum,
    flowNs: typeof manychat_flow_ns === "string" ? manychat_flow_ns.trim() : "",
    tagIdNum: Number.parseInt(String(manychat_tag_id ?? "").trim(), 10),
    fieldsUpdated: fieldUpdates.length > 0,
    resolvedFields: resolvedFieldsOf(fieldUpdates),
  };
  const sent = {
    success: true,
    subscriber_id: subscriberId,
    fields_updated: fieldUpdates.length,
    resolved_fields: delivery.resolvedFields,
  };
  const hasTag = Number.isFinite(delivery.tagIdNum);
  const sendFlowChosen =
    String(config.manychat_delivery ?? "").trim() === "sendFlow";
  if (delivery.flowNs && sendFlowChosen) {
    const flowResult = await deliverBySendFlow(delivery);
    return {
      ...sent,
      delivery: "sendFlow",
      flow_ns: delivery.flowNs,
      flow_result: flowResult,
      destination_phone: ctx.contactPhone,
    };
  }
  if (!hasTag) {
    return {
      ...sent,
      message: "No tag or flow configured",
      destination_phone: ctx.contactPhone,
    };
  }
  const { tag_result, tag_wait } = await deliverByTag(delivery);
  const flowNsKey =
    config.manychat_delivery !== "sendFlow"
      ? { flow_ns: delivery.flowNs || null }
      : {};
  return {
    ...sent,
    delivery: "tag",
    tag_id: manychat_tag_id,
    ...flowNsKey,
    tag_result,
    tag_wait,
    destination_phone: ctx.contactPhone,
  };
}

/**
 * The ManyChat WhatsApp step. A lead alert to a client or recipient phone holds
 * a per-destination lock, so two alerts never overwrite each other's fields.
 */
export async function executeSendWhatsapp(
  supabase: any,
  config: any,
  data: any,
  tenantId: string,
) {
  const phoneFieldForLock = explicitPhoneField(config);
  const destinationForLock =
    phoneFieldForLock && data?.[phoneFieldForLock] != null
      ? String(data[phoneFieldForLock]).trim()
      : "";
  const useDestinationLock = Boolean(
    destinationForLock &&
    (data?.lead_name || data?.contact_name) &&
    (phoneFieldForLock === "client_phone" ||
      phoneFieldForLock === "recipient_phone"),
  );
  if (useDestinationLock) {
    return withManyChatDestinationLock(supabase, destinationForLock, () =>
      executeSendWhatsappCore(supabase, config, data, tenantId),
    );
  }
  return executeSendWhatsappCore(supabase, config, data, tenantId);
}
