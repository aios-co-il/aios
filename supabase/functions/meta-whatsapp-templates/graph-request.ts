// One Graph call over the line's transport (Meta directly or Kapso's proxy),
// with Meta's error kept for the caller.
import type { CloudApiTransport } from "../_shared/kapso/cloud-api.ts";

export type MetaError = {
  message?: string;
  error_user_msg?: string;
  error_subcode?: number;
  [key: string]: unknown;
};

export type GraphResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; metaError: MetaError };

/** Sends the call; a refusal comes back as `ok: false`, never thrown. */
export async function graphRequest<T>(
  url: URL,
  transport: CloudApiTransport,
  init?: RequestInit,
): Promise<GraphResult<T>> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...transport.headers,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok || data?.error) {
    const error: MetaError = data?.error ?? {};
    return {
      ok: false,
      status: response.status || 502,
      error:
        error.error_user_msg || error.message || "Meta template request failed",
      metaError: error,
    };
  }
  return { ok: true, data };
}
