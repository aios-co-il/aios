// One Kapso Platform API request, shared by the platform client.
import {
  isRecord,
  KapsoApiError,
  type KapsoEnvelope,
} from "./platform-response.ts";

/** One Platform API request; a non-2xx answer throws KapsoApiError. */
export async function kapsoRequest(
  url: string,
  apiKey: string,
  init?: RequestInit,
): Promise<KapsoEnvelope> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  const text = await response.text();
  let body: KapsoEnvelope = {};
  try {
    const parsed: unknown = text ? JSON.parse(text) : {};
    body = isRecord(parsed) ? parsed : {};
  } catch (error) {
    // A non-JSON answer (for example an HTML error page) reads as empty; a
    // 2xx one then fails in dataRecord, a non-2xx one below.
    console.warn("[kapso] platform answer is not JSON", {
      path: new URL(url).pathname,
      status: response.status,
      error,
    });
  }
  if (!response.ok) {
    const detail =
      typeof body.error === "string" ? body.error : `HTTP ${response.status}`;
    console.error("[kapso] platform request failed", {
      path: new URL(url).pathname,
      status: response.status,
      detail,
    });
    throw new KapsoApiError(response.status, detail);
  }
  return body;
}
