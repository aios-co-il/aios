// The read-only API hosts the Staging outbound guard (staging-outbound.mjs)
// lets through for GET and HEAD. Some providers expose sends as GET, so a
// path that publishes or sends stays blocked.

/** Analytics and Cloud API hosts whose GET reads Staging may make. */
export const READ_ONLY_HOSTS = [
  "graph.facebook.com",
  "googleads.googleapis.com",
  "analyticsdata.googleapis.com",
  "searchconsole.googleapis.com",
  "www.googleapis.com",
  "api.ahrefs.com",
  // Kapso's Graph-compatible proxy and Platform API.
  "api.kapso.ai",
];

/** Whether a GET or HEAD to a read-only host stays a read. */
export function readOnlyRequestAllowed(target: URL): boolean {
  // Graph API supports method overrides in the query string.
  const overridden = ["method", "_method"].some((key) => {
    const method = target.searchParams.get(key);
    return method !== null && !["GET", "HEAD"].includes(method.toUpperCase());
  });
  if (overridden) {
    return false;
  }
  return !/\/(messages|feed|photos|videos)(\/|$)/i.test(target.pathname);
}
