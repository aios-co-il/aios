// Whether a WhatsApp text goes out with a link preview card. A report, summary
// or task link to AIOS would show the marketing site's card above the text.
import { allowedAppOrigin } from "../google-oauth/app-origin.ts";
import { isSupabaseApiHost } from "../public-api/hosts.ts";

const LINKS = /https?:\/\/[^\s<>"*]+/gi;

/** False when the text links to the AIOS app or API; client sites keep their card. */
export function showsLinkPreview(text: unknown): boolean {
  const links = String(text).match(LINKS) ?? [];

  return !links.some(isAiosLink);
}

/** Green API's sendMessage field: it shows a card unless told not to. */
export function greenLinkPreview(text: unknown): { linkPreview?: false } {
  return showsLinkPreview(text) ? {} : { linkPreview: false };
}

/** Whether a link opens the AIOS app or one of its API addresses. */
function isAiosLink(link: string): boolean {
  if (!URL.canParse(link)) {
    return false;
  }

  return (
    allowedAppOrigin(link) !== null || isSupabaseApiHost(new URL(link).hostname)
  );
}
