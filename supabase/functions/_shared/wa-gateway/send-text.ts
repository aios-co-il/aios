import { lineGatewayUrl } from "./line-gateway-url.ts";

/** Send a text to a person or group through the gateway the line's settings name. */
export function sendManusText(
  line: {
    settings: unknown;
    instanceId: string;
    apiKey: string;
    integrationId?: string;
  },
  chatId: string,
  body: string,
): Promise<Response> {
  const isGroup = chatId.includes("@g.us");
  const payload = isGroup
    ? { groupId: chatId, body }
    : { to: chatId.replace(/[^0-9]/g, ""), body };
  const path = isGroup ? "send/group" : "send/text";
  return fetch(
    `${lineGatewayUrl(line.settings, undefined, {
      integrationId: line.integrationId,
    })}/api/v1/instances/${line.instanceId}/${path}`,
    {
      method: "POST",
      headers: {
        "X-Api-Key": line.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
}
