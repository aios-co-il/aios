/** The call fields Maskyoo sends, each under any of its names. */
import type { CallParams } from "./params.ts";
import { normalizePhone } from "./phone.ts";

export type CallFields = {
  phone: string | null;
  description: string;
  maskyooNumber: string;
  contactName: string;
  callStatus: string;
  callDuration: string;
};

/** The tenant id, without the "?event=hangup" Maskyoo may append to it. */
export function readTenantId(allParams: CallParams): string {
  let tenantId =
    allParams.tenant_id || allParams.tenantId || allParams.tid || "";
  if (tenantId.includes("?")) {
    tenantId = tenantId.split("?")[0];
  }
  return tenantId;
}

/** Caller phone (local form), description, Maskyoo number, name, status and duration. */
export function readCallFields(allParams: CallParams): CallFields {
  const rawPhone =
    allParams.cli ||
    allParams.cli_unformatted ||
    allParams.caller ||
    allParams.phone ||
    allParams.caller_phone ||
    allParams.callerid ||
    "";
  return {
    phone: normalizePhone(rawPhone),
    description:
      allParams.description || allParams.desc || allParams.source || "",
    maskyooNumber: allParams.maskyoo || allParams.maskyoo_number || "",
    contactName:
      allParams.private_field1 ||
      allParams.contact_name ||
      allParams.name ||
      "",
    callStatus: allParams.call_status || allParams.status || "",
    callDuration: allParams.call_duration || allParams.duration || "",
  };
}

/** Whether the tenant asked for missed calls only and this one was answered. */
export function skipAnsweredCall(
  allParams: CallParams,
  callStatus: string,
): boolean {
  const onlyMissedCalls =
    allParams.only_missed === "true" || allParams.filter === "missed";
  const answeredStatuses = ["answered", "success", "completed", "נענתה"];
  return (
    onlyMissedCalls &&
    answeredStatuses.some((s) => callStatus.toLowerCase().includes(s))
  );
}
