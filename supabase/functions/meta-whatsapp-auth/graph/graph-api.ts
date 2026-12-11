// Calls to Meta's Graph API with a bearer token; a refusal throws GraphError.
import { DEFAULT_META_GRAPH_VERSION } from "../../_shared/meta-whatsapp.ts";

export type MetaError = {
  message?: string;
  error_user_msg?: string;
  error_subcode?: number;
  [key: string]: unknown;
};

/** Meta refused the call; `metaError` is Graph's error object. */
export class GraphError extends Error {
  constructor(
    message: string,
    readonly metaError: MetaError,
  ) {
    super(message);
  }
}

/** One page of a Graph edge. */
export type GraphList<T> = { data?: Array<T> };

/** GETs (or sends `init`) to `path` and returns the parsed JSON. */
export async function graphJson<T>(
  path: string,
  token: string,
  init?: RequestInit,
  graphVersion = DEFAULT_META_GRAPH_VERSION,
): Promise<T> {
  const response = await fetch(
    `https://graph.facebook.com/${graphVersion}/${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    },
  );
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!response.ok || data?.error) {
    const error: MetaError = data?.error ?? {};
    throw new GraphError(
      error.error_user_msg ||
        error.message ||
        `Meta Graph API error (${response.status})`,
      error,
    );
  }
  return data;
}

/** POSTs a JSON body to `path`. */
export async function graphPost<T>(
  path: string,
  token: string,
  body: unknown,
  graphVersion: string,
): Promise<T> {
  return await graphJson<T>(
    path,
    token,
    { method: "POST", body: JSON.stringify(body) },
    graphVersion,
  );
}

/** Graph's error object for a thrown GraphError, else undefined. */
export function metaErrorOf(error: unknown): MetaError | undefined {
  return error instanceof GraphError ? error.metaError : undefined;
}
