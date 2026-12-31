/** ElevenLabs' REST API on one account's key. */
import { isRecord } from "../_shared/is-record.ts";

const API = "https://api.elevenlabs.io";
const TIMEOUT_MS = 20_000;
const REASON_CHARS = 200;

/** ElevenLabs refused or did not answer. The message names the step and ElevenLabs' reason, never a key. */
export class ElevenLabsError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = "ElevenLabsError";
  }
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

/** Calls one path and returns its JSON object; throws an ElevenLabsError otherwise. */
export type ElevenLabsApi = (
  method: Method,
  path: string,
  body?: unknown,
) => Promise<Record<string, unknown>>;

export function elevenLabsApi(
  apiKey: string,
  fetcher: typeof fetch,
): ElevenLabsApi {
  return async (method, path, body) => {
    const step = `${method} ${path.split("?")[0]}`;
    let response: Response;
    try {
      response = await fetcher(`${API}${path}`, {
        method,
        headers: { "xi-api-key": apiKey, "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (e) {
      const reason = e instanceof Error ? e.name : "network error";
      throw new ElevenLabsError(`${step}: no answer (${reason})`);
    }
    const answer: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new ElevenLabsError(
        `${step}: ${response.status} ${reasonOf(answer)}`.trim(),
        response.status,
      );
    }
    return isRecord(answer) ? answer : {};
  };
}

/** A string field of an answer that the copy cannot go on without. */
export function textField(
  answer: Record<string, unknown>,
  field: string,
): string {
  const value = answer[field];
  if (typeof value !== "string" || !value) {
    throw new ElevenLabsError(`ElevenLabs answered without ${field}`);
  }
  return value;
}

/** `detail` is a string, or an object with a `message`; validation errors come as a list. */
function reasonOf(answer: unknown): string {
  const detail = isRecord(answer) ? answer.detail : null;
  const reason = isRecord(detail) ? detail.message : detail;
  return typeof reason === "string"
    ? reason.slice(0, REASON_CHARS)
    : JSON.stringify(reason ?? "").slice(0, REASON_CHARS);
}
