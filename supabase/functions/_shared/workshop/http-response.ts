/** Parsing the raw HTTP/1.1 responses of the pinned fetch (../public-fetch.ts). Plain TypeScript, no Deno APIs. */

/** Reads a chunked HTTP/1.1 body (the bytes after the header block). */
export function decodeChunked(raw: Uint8Array): Uint8Array {
  return readChunked(raw).body;
}

/** The decoded chunks, and whether the closing zero-size chunk arrived. */
function readChunked(raw: Uint8Array): { body: Uint8Array; complete: boolean } {
  const parts: Array<Uint8Array> = [];
  let at = 0;
  let total = 0;
  let complete = false;
  const lineEnd = (from: number) => {
    for (let i = from; i < raw.length - 1; i++) {
      if (raw[i] === 13 && raw[i + 1] === 10) {
        return i;
      }
    }
    return -1;
  };
  while (at < raw.length) {
    const end = lineEnd(at);
    if (end < 0) {
      break;
    }
    const size = Number.parseInt(
      new TextDecoder().decode(raw.subarray(at, end)).split(";")[0].trim(),
      16,
    );
    if (!Number.isFinite(size) || size < 0) {
      break;
    }
    if (size === 0) {
      complete = true;
      break;
    }
    const start = end + 2;
    if (start + size > raw.length) {
      parts.push(raw.subarray(start));
      total += raw.length - start;
      break;
    }
    const chunk = raw.subarray(start, start + size);
    parts.push(chunk);
    total += chunk.length;
    at = start + size + 2;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return { body: out, complete };
}

/** Splits a raw HTTP/1.1 response into status, headers and the decoded body. */
export function parseHttpResponse(raw: Uint8Array): {
  status: number;
  headers: Headers;
  body: Uint8Array;
  /** False when a chunked body stopped before its closing chunk. */
  complete: boolean;
} | null {
  let split = -1;
  for (let i = 0; i < raw.length - 3; i++) {
    if (
      raw[i] === 13 &&
      raw[i + 1] === 10 &&
      raw[i + 2] === 13 &&
      raw[i + 3] === 10
    ) {
      split = i;
      break;
    }
  }
  if (split < 0) {
    return null;
  }
  const head = new TextDecoder().decode(raw.subarray(0, split));
  const [statusLine, ...lines] = head.split("\r\n");
  const status = Number(statusLine.split(" ")[1]);
  if (!Number.isInteger(status)) {
    return null;
  }
  const headers = new Headers();
  for (const line of lines) {
    const idx = line.indexOf(":");
    if (idx > 0) {
      headers.append(line.slice(0, idx).trim(), line.slice(idx + 1).trim());
    }
  }
  const rest = raw.subarray(split + 4);
  if (/chunked/i.test(headers.get("transfer-encoding") ?? "")) {
    const chunked = readChunked(rest);
    return { status, headers, body: chunked.body, complete: chunked.complete };
  }
  return { status, headers, body: rest, complete: true };
}

/**
 * Why a fetched body cannot be used, or null when it is whole: larger than allowed, cut off by
 * the read limit, or shorter than the Content-Length the server announced (the connection
 * dropped). A partial picture or page is refused rather than passed on as if it were complete.
 * `cleanClose: false` (the server hung up without a TLS close_notify) leaves only the framing to
 * prove the body whole, so a body with neither Content-Length nor chunked encoding is refused.
 */
export function bodyProblem(
  response: { headers: Headers; body: Uint8Array; complete?: boolean },
  options: { maxBytes: number; capped: boolean; cleanClose?: boolean },
): string | null {
  const chunked = /chunked/i.test(
    response.headers.get("transfer-encoding") ?? "",
  );
  const announced = Number(response.headers.get("content-length"));
  const hasLength =
    !chunked &&
    response.headers.has("content-length") &&
    Number.isFinite(announced) &&
    announced >= 0;
  if (
    options.capped ||
    response.body.length > options.maxBytes ||
    (hasLength && announced > options.maxBytes)
  ) {
    return "הקובץ גדול מדי";
  }
  const unframed = !chunked && !hasLength;
  if (
    response.complete === false ||
    (hasLength && response.body.length < announced) ||
    (options.cleanClose === false && unframed)
  ) {
    return "ההורדה נקטעה באמצע";
  }
  return null;
}
