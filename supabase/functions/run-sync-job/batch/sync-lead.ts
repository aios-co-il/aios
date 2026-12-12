// One lead's sync: find or create its ManyChat subscriber, set the phone
// field, add the tag and save the subscriber id on the lead. A lead that
// cannot be linked is marked (SYNC_CONFLICT or NEEDS_MANUAL_LINK) so the job
// moves on instead of retrying it forever.
import {
  formatPhoneForManyChat,
  getPhoneLookupCandidates,
} from "../../_shared/manychat/phone.ts";
import { findSubscriber } from "../manychat/find.ts";
import { addTag, createSubscriber, setCustomField } from "../manychat/write.ts";
import type { SubscriberLead } from "../manychat/write.ts";

/** A lead row the job reads. */
export type JobLead = SubscriberLead & { id: string; phone: string };

/** What the job needs to talk to ManyChat. */
export type ManyChatTarget = {
  apiKey: string;
  phoneFieldId: number | null;
  tagId: number;
};

/** The subscriber linked, or why the lead was skipped. */
export type LeadOutcome = {
  subscriberId: string | null;
  wasSkipped: boolean;
  errorMessage: string | null;
};

/** Links one lead to a ManyChat subscriber. */
export async function syncLead(
  supabase: any,
  target: ManyChatTarget,
  lead: JobLead,
): Promise<LeadOutcome> {
  const { apiKey, phoneFieldId } = target;
  const formattedPhone = formatPhoneForManyChat(lead.phone);
  const phoneCandidates = getPhoneLookupCandidates(lead.phone);
  const outcome: LeadOutcome = {
    subscriberId: null,
    wasSkipped: false,
    errorMessage: null,
  };

  try {
    outcome.subscriberId = await findSubscriber(
      apiKey,
      lead,
      phoneCandidates,
      phoneFieldId,
    );

    if (!outcome.subscriberId) {
      outcome.subscriberId = await createOrRefind(
        target,
        lead,
        formattedPhone,
        phoneCandidates,
      );
      if (!outcome.subscriberId) {
        outcome.wasSkipped = true;
        outcome.errorMessage = `Could not create/find subscriber`;
        await markLead(supabase, lead.id, "SYNC_CONFLICT");
      }
    }

    if (outcome.subscriberId && !outcome.wasSkipped) {
      if (phoneFieldId) {
        await setCustomField(
          apiKey,
          outcome.subscriberId,
          phoneFieldId,
          `+${formattedPhone}`,
        );
      }
      await addTag(apiKey, outcome.subscriberId, target.tagId);
      await markLead(supabase, lead.id, outcome.subscriberId);
    }
  } catch (err) {
    outcome.wasSkipped = true;
    outcome.errorMessage = err instanceof Error ? err.message : "Unknown error";
    try {
      await markLead(supabase, lead.id, "NEEDS_MANUAL_LINK");
    } catch (updateErr) {
      console.error("Failed to mark lead as NEEDS_MANUAL_LINK:", updateErr);
    }
  }
  return outcome;
}

/** A new subscriber's id; when ManyChat says it already exists, looks it up again. */
async function createOrRefind(
  target: ManyChatTarget,
  lead: JobLead,
  formattedPhone: string,
  phoneCandidates: Array<string>,
): Promise<string | null> {
  const createData = await createSubscriber(
    target.apiKey,
    lead,
    formattedPhone,
  );
  if (createData.status === "success" && createData.data?.id) {
    return createData.data.id;
  }
  if (JSON.stringify(createData).toLowerCase().includes("already exists")) {
    return await findSubscriber(
      target.apiKey,
      lead,
      phoneCandidates,
      target.phoneFieldId,
    );
  }
  return null;
}

/** Saves the subscriber id (or a conflict marker) on the lead. */
async function markLead(supabase: any, leadId: string, value: string) {
  await supabase
    .from("leads")
    .update({ manychat_subscriber_id: value })
    .eq("id", leadId);
}
