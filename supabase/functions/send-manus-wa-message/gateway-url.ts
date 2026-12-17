import { lineGatewayUrl } from "../_shared/wa-gateway/line-gateway-url.ts";

/** Full gateway POST URL for a text or group send from this line. */
export function manusSendUrl(
  settings: unknown,
  integrationId: string,
  instanceId: string,
  group: boolean,
): string {
  const path = group ? "send/group" : "send/text";
  return `${lineGatewayUrl(settings, undefined, { integrationId })}/api/v1/instances/${instanceId}/${path}`;
}
