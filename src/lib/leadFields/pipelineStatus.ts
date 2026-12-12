import { compactText } from "./compactText";

/** Whether a CSV status reads like a secondary (response) status. */
export function looksLikeResponseStatusLabel(
  value: string | null | undefined,
): boolean {
  if (!value || !value.trim()) {
    return false;
  }
  const n = compactText(value);
  return /איןמענה|איןעמנה|ללאמענה|לאענה|noanswer|מכחיש|לארלוונטי|לאלרוונטי|לארלווטני|בעבודה|inprogress|deniescontact|notrelevant|תפוס|לאזמין|לאמעוניין|כפול/.test(
    n,
  );
}

/** Whether a CSV status reads like a pipeline stage. */
export function looksLikePipelineStatusLabel(
  value: string | null | undefined,
): boolean {
  return matchPipelineStatus(value) != null;
}

/** The pipeline stage key a CSV status names, if any. */
export function matchPipelineStatus(
  value: string | null | undefined,
): string | null {
  if (!value || !value.trim()) {
    return null;
  }
  const n = compactText(value);
  if (/נקבעה?פגישה|meetingscheduled|^meeting$|בתיאום/.test(n)) {
    return "meeting_scheduled";
  }
  if (
    /נשלחההצעה|הצעתמחיר|אחריהצעה|ממתיןלהצעה|proposalsent|^proposal$/.test(n)
  ) {
    return "proposal_sent";
  }
  if (/משאומתן|ממתיןלהחלטה|^negotiation$/.test(n)) {
    return "negotiation";
  }
  if (/יצרנוקשר|^contacted$|^contact$/.test(n)) {
    return "contacted";
  }
  if (/^פולואפ$|^followup$|^follow_up$|לתאממחדש/.test(n)) {
    return "follow_up";
  }
  if (/^נסגר$|^closed$|^won$|^lost$/.test(n)) {
    return "closed";
  }
  if (/^חדש$|^new$/.test(n)) {
    return "new";
  }
  return null;
}
