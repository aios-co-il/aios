import { mergeJsonStringParams } from "../_shared/provider-json.ts";

/** Maskyoo sends its fields in the query string, a body, or both. */

export type HookParams = Record<string, string>;

/** Query fields, then body fields over them; a body field wins a conflict. */
export async function readHookParams(
  req: Request,
  url: URL,
): Promise<HookParams> {
  const params: HookParams = {};
  url.searchParams.forEach((v, k) => {
    params[k] = v;
  });
  repairTenantId(params);
  if (req.method === "POST") {
    await addBody(req, params);
  }
  return params;
}

/**
 * Maskyoo bug: their template appends ?event=hangup after our URL that already
 * ends with ?tenant_id=..., producing tenant_id=UUID?event=hangup. Split it back.
 */
function repairTenantId(params: HookParams): void {
  if (typeof params.tenant_id === "string" && params.tenant_id.includes("?")) {
    const [realTenant, extra] = params.tenant_id.split("?", 2);
    params.tenant_id = realTenant;
    if (extra) {
      for (const pair of extra.split("&")) {
        const [k, v] = pair.split("=");
        if (k && !(k in params)) {
          params[k] = decodeURIComponent(v || "");
        }
      }
    }
  }
}

/** A JSON, form or bare body; an unreadable body adds nothing more. */
async function addBody(req: Request, params: HookParams): Promise<void> {
  const ct = req.headers.get("content-type") || "";
  try {
    if (ct.includes("application/json")) {
      mergeJsonStringParams(params, await req.json());
    } else if (ct.includes("form")) {
      const fd = await req.formData();
      fd.forEach((v, k) => {
        if (typeof v === "string") {
          params[k] = v;
        }
      });
    } else {
      const text = await req.text();
      if (text.trim().startsWith("{")) {
        mergeJsonStringParams(params, JSON.parse(text));
      } else if (text.includes("=")) {
        const bodyParams = new URLSearchParams(text);
        bodyParams.forEach((v, k) => {
          params[k] = v;
        });
      }
    }
  } catch {
    // Continue with query parameters when the optional request body cannot be parsed.
  }
}

/** One trace line with the fields received, the secret redacted. */
export function logReceived(req: Request, url: URL, params: HookParams): void {
  const safeParams = { ...params };
  if (safeParams.secret) {
    safeParams.secret = "[redacted]";
  }
  console.info(
    "maskyoo-webhook trace",
    JSON.stringify({
      stage: "received",
      method: req.method,
      path: url.pathname,
      params: safeParams,
    }),
  );
}
