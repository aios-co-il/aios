import {
  isLineGatewayRefusedError,
  lineGatewayRefusedBody,
  lineGatewayUrl,
  lineRoute,
  type LineGatewayContext,
} from "./line-gateway-url.ts";

export { isLineGatewayRefusedError };

export type LineGatewayRefused = {
  ok: false;
  body: Record<string, unknown>;
};

export type LineGatewayResolve =
  { ok: true; base: string } | LineGatewayRefused;

/** Resolves the gateway base URL, or a refusal body when settings.gateway_url is unusable. */
export function resolveLineGatewayBase(
  settings: unknown,
  context?: LineGatewayContext,
): LineGatewayResolve {
  try {
    return { ok: true, base: lineGatewayUrl(settings, undefined, context) };
  } catch (error) {
    if (isLineGatewayRefusedError(error)) {
      return { ok: false, body: lineGatewayRefusedBody(error) };
    }
    throw error;
  }
}

export type LineRouteResolve =
  { ok: true; route: { base: string; own: boolean } } | LineGatewayRefused;

/** Same as lineRoute, but returns a refusal instead of throwing on bad gateway_url. */
export function resolveLineRoute(
  settings: unknown,
  manusBase: string,
  context?: LineGatewayContext,
): LineRouteResolve {
  try {
    return { ok: true, route: lineRoute(settings, manusBase, context) };
  } catch (error) {
    if (isLineGatewayRefusedError(error)) {
      return { ok: false, body: lineGatewayRefusedBody(error) };
    }
    throw error;
  }
}

/** Logs a structured gateway refusal for automation and edge callers that throw. */
export function logLineGatewayRefusal(
  scope: string,
  body: Record<string, unknown>,
): void {
  console.error(`[${scope}] line gateway_url refused`, body);
}
