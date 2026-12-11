// preview_audience: how many people a campaign would reach, with a sample.
import { buildAudience } from "../audience/build-audience.ts";
import { reply } from "../respond.ts";
import type { WarmBody, WarmCall } from "../request/warm-call.ts";
import { CONFIRM_PHRASE } from "./confirm-phrase.ts";

/** The audience source and pasted phones the body names. */
export function audienceRequest(body: WarmBody): {
  source: string;
  manual: Array<string>;
} {
  return {
    source: String(body.audience_source ?? "prior_meta_chats"),
    manual: Array.isArray(body.manual_phones)
      ? body.manual_phones.map(String)
      : [],
  };
}

/** Counts the audience and shows its first 25. */
export async function previewAudience(call: WarmCall): Promise<Response> {
  const { source, manual } = audienceRequest(call.body);
  const audience = await buildAudience(
    call.admin,
    call.tenantId,
    call.integrationId,
    source,
    manual,
  );
  return reply({
    success: true,
    count: audience.length,
    sample: audience.slice(0, 25),
    confirm_phrase_required: CONFIRM_PHRASE,
  });
}
