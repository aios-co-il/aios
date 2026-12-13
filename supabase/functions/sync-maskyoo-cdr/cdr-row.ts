// What one Maskyoo CDR row becomes in call_logs: its status, numbers,
// duration and notes, plus the lead or client it was matched to.

/** A CDR row as cdr_query returns it (the fields this function reads). */
export interface CdrRow {
  cdr_uniqueid?: string | null;
  cdr_ani?: string | null;
  cdr_ddi?: string | null;
  call_duration?: string | null;
  call_status?: string;
  user_name?: string | null;
  user_phone?: string | null;
}

/** Digits only, with a leading 972 turned into 0; null when empty. */
export function normalizePhone(p: string | null | undefined): string | null {
  if (!p) {
    return null;
  }
  let c = p.replace(/\D/g, "");
  if (c.startsWith("972")) {
    c = "0" + c.slice(3);
  }
  return c;
}

/** The call_logs status of a Maskyoo call status; unknown ones count as completed. */
function callStatus(status: string | undefined): string {
  switch (status) {
    case "NO ANSWER":
      return "no-answer";
    case "BUSY":
      return "busy";
    case "FAILED":
      return "failed";
    default:
      return "completed";
  }
}

/** The call_logs row for this CDR row. */
export function callLogPayload(
  tenantId: string,
  r: CdrRow,
  uniqueid: string,
  match: { lead_id: string | null; client_id: string | null },
) {
  return {
    tenant_id: tenantId,
    provider: "maskyoo",
    provider_call_id: uniqueid,
    from_number: r.cdr_ani || null,
    to_number: r.cdr_ddi || null,
    duration: r.call_duration ? parseInt(r.call_duration) : null,
    status: callStatus(r.call_status),
    notes: `Maskyoo: ${r.user_name || ""} (${r.user_phone || ""}) [${r.call_status}]`,
    lead_id: match.lead_id,
    client_id: match.client_id,
  };
}
