// The call_logs rows one click-to-call writes: a failed row when Maskyoo isn't
// set up, else an initiated row later marked failed or given Maskyoo's id.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/** Who called whom, for which tenant, lead and client. */
export interface CallParties {
  tenant_id: string;
  lead_id: string | null;
  client_id: string | null;
  caller_user_id: string;
  to_number: string;
}

/** Logs a call that failed because the tenant has no active Maskyoo settings. */
export async function logUnconfiguredCall(
  supabase: SupabaseClient,
  parties: CallParties,
): Promise<unknown> {
  const { data: callLog } = await supabase
    .from("call_logs")
    .insert({
      ...parties,
      status: "failed",
      provider: "maskyoo",
      notes: "Maskyoo לא מוגדר - יש להגדיר אינטגרציה תחת הגדרות מרכזייה",
    })
    .select()
    .single();
  return callLog;
}

/** Logs the call as initiated from userPhone; a failed insert throws. */
export async function logInitiatedCall(
  supabase: SupabaseClient,
  parties: CallParties,
  userPhone: string,
): Promise<{ id: string } & Record<string, unknown>> {
  const { tenant_id, lead_id, client_id, caller_user_id, to_number } = parties;
  const { data: callLog, error: insertError } = await supabase
    .from("call_logs")
    .insert({
      tenant_id,
      lead_id,
      client_id,
      caller_user_id,
      from_number: userPhone,
      to_number,
      status: "initiated",
      provider: "maskyoo",
    })
    .select()
    .single();
  if (insertError) {
    throw insertError;
  }
  return callLog;
}

/** Marks the call failed with Maskyoo's answer in its notes. */
export async function markCallFailed(
  supabase: SupabaseClient,
  callLogId: string,
  maskyooData: unknown,
): Promise<void> {
  await supabase
    .from("call_logs")
    .update({
      status: "failed",
      notes: `Maskyoo error: ${JSON.stringify(maskyooData)}`,
    })
    .eq("id", callLogId);
}

/** Saves Maskyoo's call uuid on the call. */
export async function saveProviderCallId(
  supabase: SupabaseClient,
  callLogId: string,
  callUuid: string,
): Promise<void> {
  await supabase
    .from("call_logs")
    .update({ provider_call_id: callUuid })
    .eq("id", callLogId);
}
