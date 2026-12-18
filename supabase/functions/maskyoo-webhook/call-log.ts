/** The tenant's call_logs row for one Maskyoo call, inserted or updated. */
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { CallTarget } from "./call-target.ts";
import type { HookParams } from "./params.ts";

/** Maskyoo's status text mapped to a call_logs status. */
export function mapCallStatus(rawStatus: string): string {
  return rawStatus.includes("ANSWER") && !rawStatus.includes("NO")
    ? "completed"
    : rawStatus.includes("NO ANSWER") || rawStatus === "NOANSWER"
      ? "no-answer"
      : rawStatus.includes("BUSY")
        ? "busy"
        : rawStatus.includes("RINGING")
          ? "ringing"
          : rawStatus.includes("FAILED")
            ? "failed"
            : "completed";
}

export type CallLogInput = {
  tenant_id: string;
  uniqueid: string;
  callerUserId: string;
  forwardedTo: string | null;
  target: CallTarget;
  params: HookParams;
};

/** Saves the call by provider_call_id within the tenant; the save error, if any. */
export async function saveCallLog(
  supabase: SupabaseClient,
  input: CallLogInput,
): Promise<{ message: string } | null> {
  const { tenant_id, uniqueid, params } = input;
  const rawStatus = (params.call_status || params.status || "")
    .toString()
    .toUpperCase();
  const status = mapCallStatus(rawStatus);

  const { data: existing } = await supabase
    .from("call_logs")
    .select("id")
    .eq("tenant_id", tenant_id)
    .eq("provider", "maskyoo")
    .eq("provider_call_id", uniqueid)
    .maybeSingle();

  const recording = params.recording || params.recording_url || null;
  const noteParts = [`Maskyoo [${rawStatus}]`];
  if (params.event) {
    noteParts.push(`event=${params.event}`);
  }
  if (recording) {
    noteParts.push(`recording=${recording}`);
  }

  const payload = {
    tenant_id,
    provider: "maskyoo",
    provider_call_id: uniqueid,
    caller_user_id: input.callerUserId,
    from_number: params.cli || params.cli_unformatted || params.cdr_ani || null,
    to_number:
      params.maskyoo || params.maskyoo_unformatted || params.cdr_ddi || null,
    duration:
      params.call_duration || params.duration
        ? parseInt(params.call_duration || params.duration)
        : null,
    status,
    recording_url: recording,
    notes:
      noteParts.join(" | ") +
      (input.forwardedTo ? ` | forwarded_to=${input.forwardedTo}` : ""),
    lead_id: input.target.lead_id,
    client_id: input.target.client_id,
  };

  const { error: saveError } = existing
    ? await supabase.from("call_logs").update(payload).eq("id", existing.id)
    : await supabase.from("call_logs").insert(payload);
  return saveError;
}
