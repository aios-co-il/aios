import type { CloudDirectProvider } from "../types.ts";

/** The model a cloud agent runs; "" leaves the Cursor default. */
export function modelIdFor(provider: CloudDirectProvider): string {
  if (provider === "grok") {
    return Deno.env.get("GROK_MODEL_ID") || "cursor-grok-4.6-high-fast";
  }
  return Deno.env.get("CURSOR_MODEL_ID") || "";
}

/** The Cursor cloud environment a new agent starts in. */
export function envNameFor(provider: CloudDirectProvider): string | undefined {
  if (provider === "grok") {
    return (
      Deno.env.get("GROK_CLOUD_ENV_NAME") ||
      Deno.env.get("CURSOR_CLOUD_ENV_NAME") ||
      undefined
    );
  }
  return Deno.env.get("CURSOR_CLOUD_ENV_NAME") || undefined;
}
