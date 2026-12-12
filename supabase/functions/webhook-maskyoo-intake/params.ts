/** Maskyoo sends its fields in the query string, a body, or both. */

export type CallParams = Record<string, string>;

/** Query and body fields merged; the query wins a conflict. */
export async function readParams(req: Request): Promise<CallParams> {
  const queryParams: CallParams = {};
  new URL(req.url).searchParams.forEach((value, key) => {
    queryParams[key] = value;
  });
  const bodyParams = req.method === "POST" ? await readBody(req) : {};
  return { ...bodyParams, ...queryParams };
}

/** A JSON, form, multipart or bare body; an unreadable body gives no fields. */
async function readBody(req: Request): Promise<CallParams> {
  let bodyParams: CallParams = {};
  const contentType = req.headers.get("content-type") || "";
  try {
    if (contentType.includes("application/json")) {
      bodyParams = await req.json();
    } else if (
      contentType.includes("application/x-www-form-urlencoded") ||
      contentType.includes("multipart/form-data")
    ) {
      const formData = await req.formData();
      formData.forEach((value, key) => {
        if (typeof value === "string") {
          bodyParams[key] = value;
        }
      });
    } else {
      const text = await req.text();
      if (text) {
        try {
          bodyParams = JSON.parse(text);
        } catch {
          addPairs(text, bodyParams);
        }
      }
    }
  } catch {
    // Continue with query parameters when the optional request body cannot be parsed.
  }
  return bodyParams;
}

/**
 * Adds URL-encoded pairs to the fields in place, so the pairs read before a
 * malformed one are kept.
 */
function addPairs(text: string, bodyParams: CallParams): void {
  for (const pair of text.split("&")) {
    const [key, value] = pair.split("=");
    if (key) {
      bodyParams[decodeURIComponent(key)] = value
        ? decodeURIComponent(value)
        : "";
    }
  }
}
