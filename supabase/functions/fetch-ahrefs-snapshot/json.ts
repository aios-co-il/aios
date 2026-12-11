import type { Json } from "../_shared/database.types.ts";

/** A JSON object, as Ahrefs rows and stored report JSON are. */
export type JsonObject = { [key: string]: Json | undefined };

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

/** A JSON answer with the function's CORS headers. */
export function jsonResponse(body: unknown, status?: number): Response {
  return new Response(JSON.stringify(body), {
    ...(status ? { status } : {}),
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** True for a JSON object (not null, not an array). */
export function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The JSON objects of `value` when it is an array, else none. */
export function jsonObjects(value: unknown): Array<JsonObject> {
  return Array.isArray(value) ? value.filter(isJsonObject) : [];
}
