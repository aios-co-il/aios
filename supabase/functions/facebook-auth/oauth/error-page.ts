import { htmlResponse } from "../context.ts";

/** Sends the user back to the app's origin with the error shown there. */
export function facebookErrorPage(
  frontendRedirectUri: string | undefined,
  message: string,
): Response {
  const baseUrl = frontendRedirectUri
    ? new URL(frontendRedirectUri).origin
    : "";
  return htmlResponse(
    `<html><body><script>window.location.href = '${baseUrl}/?facebook_error=${encodeURIComponent(message)}';</script></body></html>`,
  );
}
