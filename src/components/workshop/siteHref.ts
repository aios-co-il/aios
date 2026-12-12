/** A client's site address as a link: https:// unless it names its own scheme. */
export function siteHref(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}
