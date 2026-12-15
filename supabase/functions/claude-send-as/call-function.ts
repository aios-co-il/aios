import type { CallFunction } from "./send.ts";

/** Calls another edge function of this project with the service-role key. */
export function functionCaller(
  supabaseUrl: string,
  serviceRoleKey: string,
  fetchImpl: typeof fetch = fetch,
): CallFunction {
  return async (name, body) => {
    const res = await fetchImpl(
      `${supabaseUrl.replace(/\/$/, "")}/functions/v1/${name}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify(body),
      },
    );
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text.slice(0, 300) };
    }
    return {
      status: res.status,
      body:
        parsed && typeof parsed === "object"
          ? Object.fromEntries(Object.entries(parsed))
          : {},
    };
  };
}
