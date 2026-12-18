/**
 * Inbound voice-note bytes from a Manus webhook payload. Refused lines (`gateway` unset)
 * never fetch; allowed lines validate the URL like inbound pictures, and the line API key
 * is sent only to the line gateway origin.
 */
import type { Fetcher } from "../_shared/carmen/whatsapp-picture/fetch.ts";
import { pictureUrlProblem } from "../_shared/carmen/whatsapp-picture/media-host.ts";

const MANUS_LINE = { provider: "manus_wa" } as const;
const REQUEST_TIMEOUT_MS = 15_000;

export type InboundMediaAuth = {
  apiKey?: string;
  /** Resolved line gateway base, or omitted when `inboundLineGateway` returned null. */
  gateway?: string | null;
};

/** Whether this line may download voice media at all (refused gateway → never). */
export function inboundVoiceMediaFetchAllowed(
  url: string,
  auth?: Pick<InboundMediaAuth, "gateway">,
): boolean {
  if (!auth?.gateway) {
    return false;
  }
  return pictureUrlProblem(url, MANUS_LINE) === null;
}

/** The line API key may go only to the same origin as the configured gateway. */
export function inboundMediaUrlAcceptsLineApiKey(
  mediaUrl: string,
  lineGateway: string,
): boolean {
  try {
    return new URL(mediaUrl).origin === new URL(lineGateway).origin;
  } catch {
    return false;
  }
}

/**
 * Fetches media when allowed for this line. Anonymous first; `X-Api-Key` only on the same
 * origin as `auth.gateway`, never on another allowlisted host.
 */
export async function fetchInboundMedia(
  url: string,
  auth?: InboundMediaAuth,
  fetcher: Fetcher = fetch,
): Promise<Blob | null> {
  if (!inboundVoiceMediaFetchAllowed(url, auth)) {
    return null;
  }
  const lineGateway = auth!.gateway!;

  try {
    const r = await fetcher(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (r.ok) {
      return await r.blob();
    }
    await r.body?.cancel();
  } catch {
    /* try authed */
  }

  if (auth?.apiKey && inboundMediaUrlAcceptsLineApiKey(url, lineGateway)) {
    try {
      const r = await fetcher(url, {
        headers: { "X-Api-Key": auth.apiKey },
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (r.ok) {
        return await r.blob();
      }
      await r.body?.cancel();
    } catch {
      /* give up */
    }
  }
  return null;
}
