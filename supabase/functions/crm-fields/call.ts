import type { Db } from "./clients.ts";
import { jsonResponse } from "./http.ts";

/** A field request's JSON body, as the write methods read it. */
export type FieldBody = {
  table_id?: string;
  field_id?: string;
  name?: string;
  key?: string;
  type?: string;
  position?: number;
  is_required?: boolean;
  is_visible?: boolean;
  config?: Record<string, unknown>;
};

/** One signed-in request and the caller's client. */
export type FieldCall = { req: Request; url: URL; db: Db };

/** The JSON body ({} when empty), or a 400 response when it is not JSON. */
export async function readBody(req: Request): Promise<FieldBody | Response> {
  try {
    const text = await req.text();
    return text ? (JSON.parse(text) as FieldBody) : {};
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }
}
