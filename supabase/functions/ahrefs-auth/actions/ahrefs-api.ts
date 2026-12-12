/** GET an Ahrefs API v3 URL with the platform key. */
export function ahrefsGet(url: URL, apiKey: string): Promise<Response> {
  return fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
  });
}

/** Today as YYYY-MM-DD (UTC). */
export function todayIso(): string {
  return new Date().toISOString().split("T")[0];
}
