// Calls another edge function of the project with the service-role key.
import type { QueueContext } from "./types.ts";

/** POSTs `body` as JSON to the edge function `name`. */
export async function callFunction(
  ctx: QueueContext,
  name: string,
  body: unknown,
): Promise<Response> {
  return await fetch(`${ctx.supabaseUrl}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ctx.supabaseKey}`,
    },
    body: JSON.stringify(body),
  });
}
