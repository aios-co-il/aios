// Which HTTP calls send a message from an unofficial WhatsApp line that has no
// queue of its own. Our gateway keeps the gap in its worker, and the official
// Cloud API has none.

/** Green API's methods that send a message: /waInstance<id>/<method>/<token>. */
const GREEN_SEND_PATH =
  /^\/waInstance([^/]+)\/(sendMessage|sendFileByUrl|sendFileByUpload|sendPoll|sendLocation|sendContact|forwardMessages)\//;
const GREEN_HOST = /(^|\.)(green-api|greenapi)\.com$/;

/** The old hosted gateway, which a line without a gateway address still uses. */
const HOSTED_GATEWAY_HOST = /\.manus\.space$/;
const GATEWAY_SEND_PATH =
  /^\/api\/v1\/instances\/([^/]+)\/send\/(?!reaction\b)[^/]+$/;

/** The line this call sends from, or null when it is not such a send. */
export function pacedLineKey(url: string, method: string): string | null {
  if (method.toUpperCase() !== "POST" || !URL.canParse(url)) {
    return null;
  }
  const { hostname, pathname } = new URL(url);
  if (GREEN_HOST.test(hostname)) {
    const instance = GREEN_SEND_PATH.exec(pathname)?.[1];

    return instance ? `green_api:${instance}` : null;
  }
  if (HOSTED_GATEWAY_HOST.test(hostname)) {
    const instance = GATEWAY_SEND_PATH.exec(pathname)?.[1];

    return instance ? `hosted_gateway:${instance}` : null;
  }
  return null;
}
