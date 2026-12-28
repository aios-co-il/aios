export async function timedFetch(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<{
  status: number | null;
  latency: number;
  body: string;
  error?: string;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    // Always read the body, so the connection is released
    const body = await res.text().catch(() => "");
    return {
      status: res.status,
      latency: Math.round(performance.now() - t0),
      body,
    };
  } catch (e) {
    return {
      status: null,
      latency: Math.round(performance.now() - t0),
      body: "",
      error: e instanceof Error ? e.message : String(e),
    };
  } finally {
    clearTimeout(timer);
  }
}
