import {
  logLineGatewayRefusal,
  resolveLineGatewayBase,
} from "../_shared/wa-gateway/line-gateway-resolve.ts";

export type WebhookLineGateway =
  | { gateway: string; refused: null }
  | { gateway: null; refused: Record<string, unknown> };

/**
 * Resolves the line gateway for outbound calls from the webhook (reactions, media).
 * Inbound storage must continue when the URL is disallowed: returns null gateway and
 * a structured refusal body instead of throwing.
 */
export function webhookLineGateway(
  settings: unknown,
  integrationId: string,
): WebhookLineGateway {
  const resolved = resolveLineGatewayBase(settings, { integrationId });
  if (!resolved.ok) {
    logLineGatewayRefusal("manus-wa-webhook", resolved.body);
    return { gateway: null, refused: resolved.body };
  }
  return { gateway: resolved.base, refused: null };
}
