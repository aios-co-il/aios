// Downloads one file an agent asked to keep and streams it into the bucket: https only, at most
// two redirects and each to an allowed host, a declared length of at most MAX_FILE_BYTES, and one
// of KEPT_TYPES (never SVG, which could run script from the API domain). The body is counted on
// the way, so a file longer than it declared is cut off and never kept.
import type { Fetcher, FileBucket, KeptFile } from "./ports.ts";

/** The bucket downloaded files are kept in. */
export const AGENT_URL_FILES_BUCKET = "agent-url-files";

/** The largest file kept, in bytes (the bucket's own limit). */
export const MAX_FILE_BYTES = 200 * 1024 * 1024;

/** The types kept, the same list as the bucket's allowed_mime_types. */
export const KEPT_TYPES: ReadonlySet<string> = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "audio/mpeg",
  "audio/mp4",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/webm",
]);

/** A source that redirects more often than this is not followed further. */
const MAX_REDIRECTS = 2;
/** How long the source may take to start answering, in milliseconds; the body itself is not timed. */
const HEADERS_TIMEOUT_MS = 30_000;

export type DownloadResult =
  | { ok: true; path: string; mime: string; size: number }
  | { ok: false; reason: string };

/** Keeps `file` in the bucket under its tenant's folder. Never rejects. */
export async function keepFile(
  file: KeptFile,
  allowedHosts: Array<string>,
  bucket: FileBucket,
  fetcher: Fetcher = fetch,
): Promise<DownloadResult> {
  const answer = await fetchAllowed(file.source_url, allowedHosts, fetcher);
  if ("reason" in answer) {
    return { ok: false, reason: answer.reason };
  }

  const response = answer.response;
  const problem = responseProblem(response);
  const body = response.body;
  if (problem || !body) {
    await body?.cancel();
    return { ok: false, reason: problem ?? "source sent no body" };
  }

  const mime = baseType(response.headers.get("content-type"));
  const size = Number(response.headers.get("content-length"));
  const path = `${file.tenant_id}/${file.id}/${file.file_name}`;
  try {
    await bucket.upload(path, counted(body, size), mime, size);
  } catch (cause) {
    return {
      ok: false,
      reason: `keeping failed: ${cause instanceof Error ? cause.message : "error"}`,
    };
  }

  return { ok: true, path, mime, size };
}

/** Whether `host` is listed, or lies under a listed `.domain`. */
export function hostAllowed(host: string, allowed: Array<string>): boolean {
  const name = host.toLowerCase();

  return allowed.some((entry) =>
    entry.startsWith(".") ? name.endsWith(entry) : name === entry,
  );
}

/** The final answer from an allowed address; redirects are followed by hand and each target checked. */
async function fetchAllowed(
  url: string,
  allowedHosts: Array<string>,
  fetcher: Fetcher,
): Promise<{ response: Response } | { reason: string }> {
  let target = url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const address = new URL(target);
    if (
      address.protocol !== "https:" ||
      address.port !== "" ||
      address.username !== "" ||
      address.password !== "" ||
      !hostAllowed(address.hostname, allowedHosts)
    ) {
      return { reason: `host ${address.hostname} is not allowed` };
    }

    const headersTimeout = new AbortController();
    const timer = setTimeout(() => headersTimeout.abort(), HEADERS_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetcher(target, {
        redirect: "manual",
        signal: headersTimeout.signal,
      });
    } catch (cause) {
      return { reason: `download failed: ${errorName(cause)}` };
    } finally {
      clearTimeout(timer);
    }

    const next = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && next) {
      await response.body?.cancel();
      target = new URL(next, target).toString();
      continue;
    }
    return { response };
  }

  return { reason: "too many redirects" };
}

/** Why a response is not kept, or null when it is a file we keep. */
function responseProblem(response: Response): string | null {
  if (response.status !== 200) {
    return `source answered HTTP ${response.status}`;
  }
  const mime = baseType(response.headers.get("content-type"));
  if (!KEPT_TYPES.has(mime)) {
    return `type ${mime || "unknown"} is not a kept video, image or audio type`;
  }
  const size = Number(response.headers.get("content-length") ?? "");
  if (!Number.isInteger(size) || size <= 0) {
    return "source did not declare the file's length";
  }
  if (size > MAX_FILE_BYTES) {
    return `file is ${size} bytes, over the ${MAX_FILE_BYTES} limit`;
  }

  return null;
}

/** The body, passed on chunk by chunk, failing once it runs past `declared` bytes. */
function counted(
  body: ReadableStream<Uint8Array>,
  declared: number,
): ReadableStream<Uint8Array> {
  let total = 0;

  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.length;
        if (total > declared) {
          controller.error(new Error("file is longer than it declared"));
          return;
        }
        controller.enqueue(chunk);
      },
      flush(controller) {
        if (total !== declared) {
          controller.error(new Error("file is shorter than it declared"));
        }
      },
    }),
  );
}

/** A content type without its parameters, lower case. */
function baseType(header: string | null): string {
  return (header ?? "").split(";")[0].trim().toLowerCase();
}

/** An error's kind for a reason: its message may quote the signed source URL. */
function errorName(cause: unknown): string {
  return cause instanceof Error ? cause.name : "error";
}
