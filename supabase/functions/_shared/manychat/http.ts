// Reading ManyChat's answers, which are not always JSON.

/** The JSON body, or a marker with the status and the first 500 characters. */
export async function safeJson(res: Response): Promise<any> {
  const contentType = res.headers.get("content-type") || "";
  const text = await res.text();
  if (!contentType.includes("application/json")) {
    return { __nonJson: true, status: res.status, text: text.slice(0, 500) };
  }
  try {
    return JSON.parse(text);
  } catch (_e) {
    return { __parseError: true, status: res.status, text: text.slice(0, 500) };
  }
}

/** The headers every ManyChat call sends. */
export function manychatHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

/** Waits after a 429 before the next try. */
export async function rateLimitPause(): Promise<void> {
  await new Promise((r) => setTimeout(r, 2000));
}
