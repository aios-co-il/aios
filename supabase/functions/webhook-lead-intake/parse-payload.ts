import { type LeadPayload, pickCampaignName } from "./lead-payload.ts";
import { parseWixForm } from "./wix-form.ts";

/** Reads a Wix form submission or a flat JSON lead into one payload. */
export function parseIntakePayload(
  // deno-lint-ignore no-explicit-any
  rawBody: any,
): { payload: LeadPayload; parsedFormData: Record<string, string> } {
  let payload: LeadPayload;
  let parsedFormData: Record<string, string> = {};
  const wixSubmissions = rawBody?.data?.submissions;
  if (wixSubmissions && Array.isArray(wixSubmissions)) {
    ({ payload, parsedFormData } = parseWixForm(rawBody, wixSubmissions));
  } else {
    // Standard flat JSON payload
    payload = rawBody as LeadPayload;
    payload.campaign_name = pickCampaignName(rawBody) || payload.campaign_name;
    const suppliedAnswers =
      rawBody?.form_data ?? rawBody?.answers ?? rawBody?.questions_and_answers;
    if (
      suppliedAnswers &&
      typeof suppliedAnswers === "object" &&
      !Array.isArray(suppliedAnswers)
    ) {
      parsedFormData = Object.fromEntries(
        Object.entries(suppliedAnswers)
          .filter(([, value]) => value != null && String(value).trim())
          .map(([key, value]) => [key, String(value)]),
      );
    }
  }

  payload.campaign_name = payload.campaign_name || pickCampaignName(rawBody);
  return { payload, parsedFormData };
}
