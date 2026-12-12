// deno-lint-ignore-file no-explicit-any
import {
  formatPhoneForManyChat,
  getPhoneLookupCandidates,
} from "../_shared/manychat/phone.ts";
import { getPhoneNumberFieldId } from "./phone-field-id.ts";
import { createManyChatSubscriber } from "./subscriber-create.ts";
import {
  findSubscriberByCustomField,
  findSubscriberByEmail,
  findSubscriberByPhone,
} from "./subscriber-lookup.ts";
import {
  addTagToSubscriber,
  setPhoneCustomField,
} from "./subscriber-update.ts";

export interface SyncLead {
  id: string;
  phone: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  tenant_id: string;
}

/**
 * Finds the lead's ManyChat subscriber (phone, email, then the phone_number
 * custom field), or creates and tags one; a found subscriber gets its
 * phone_number field set.
 */
export async function resolveSubscriber(
  apiKey: string,
  supabase: any,
  lead: SyncLead,
  defaultTagId: number,
): Promise<{ subscriberId: string | null; wasExisting: boolean }> {
  const phoneCandidates = getPhoneLookupCandidates(lead.phone);
  const formattedPhone = formatPhoneForManyChat(lead.phone);

  // STEP 1: Try to find existing subscriber by phone (SEQUENTIAL)
  let subscriberId = await findSubscriberByPhone(apiKey, phoneCandidates);
  let wasExisting = false;

  if (subscriberId) {
    wasExisting = true;
  }

  // STEP 2: Try to find by email
  if (!subscriberId) {
    subscriberId = await findSubscriberByEmail(apiKey, lead.email);
    if (subscriberId) {
      wasExisting = true;
    }
  }

  // STEP 3: Try to find by Custom Field (phone_number) using field_id
  if (!subscriberId) {
    // Get the field_id (cached or from API)
    const fieldId = await getPhoneNumberFieldId(
      apiKey,
      supabase,
      lead.tenant_id,
    );

    if (fieldId) {
      const customFieldCandidates = [
        `+${formattedPhone}`,
        formattedPhone,
        ...phoneCandidates,
      ];
      subscriberId = await findSubscriberByCustomField(
        apiKey,
        fieldId,
        customFieldCandidates,
      );
      if (subscriberId) {
        wasExisting = true;
      }
    }
  }

  // STEP 4: If not found, create new subscriber
  if (!subscriberId) {
    const newSubscriber = await createManyChatSubscriber(apiKey, {
      contact_name: lead.contact_name,
      company_name: lead.company_name,
      phone: lead.phone,
      email: lead.email,
    });

    if (newSubscriber?.id) {
      subscriberId = newSubscriber.id;

      // STEP 5: Add tag to trigger automation (only for new subscribers)
      await addTagToSubscriber(apiKey, subscriberId, defaultTagId);
    } else {
      // Check if creation failed due to "WhatsApp ID already exists"

      // Wait a bit to avoid rate limiting
      await new Promise((r) => setTimeout(r, 2000));

      // Retry phone lookup (only valid method - not wa_id or whatsapp_phone)
      subscriberId = await findSubscriberByPhone(apiKey, phoneCandidates);

      // Retry email lookup
      if (!subscriberId) {
        subscriberId = await findSubscriberByEmail(apiKey, lead.email);
      }

      // Retry custom field lookup
      if (!subscriberId) {
        const fieldId = await getPhoneNumberFieldId(
          apiKey,
          supabase,
          lead.tenant_id,
        );
        if (fieldId) {
          const customFieldCandidates = [
            `+${formattedPhone}`,
            formattedPhone,
            ...phoneCandidates,
          ];
          subscriberId = await findSubscriberByCustomField(
            apiKey,
            fieldId,
            customFieldCandidates,
          );
        }
      }

      if (subscriberId) {
        wasExisting = true;
      } else {
        // This is likely the "WhatsApp ID already exists" scenario
        // The subscriber exists but cannot be found via any API method
      }
    }
  }

  // STEP 5.5: If subscriber was found (not created), ensure phone_number custom field is set
  if (subscriberId && wasExisting) {
    const formattedPhoneForCustomField = `+${formattedPhone}`;
    await setPhoneCustomField(
      apiKey,
      subscriberId,
      formattedPhoneForCustomField,
    );
  }

  return { subscriberId, wasExisting };
}
