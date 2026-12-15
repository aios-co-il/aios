import { supabase } from "@/integrations/supabase/client";

/** POST one action to the serpapi-auth function as the signed-in user. */
export async function callSerpApiAuth(action: string, body?: unknown) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    throw new Error("Not authenticated");
  }
  return fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/serpapi-auth?action=${action}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    },
  );
}

/** Run a write action and throw its `error` (or the fallback) when it fails. */
export async function writeSerpApiAuth(
  action: string,
  fallback: string,
  body?: unknown,
) {
  const response = await callSerpApiAuth(action, body);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || fallback);
  }
  return data;
}
